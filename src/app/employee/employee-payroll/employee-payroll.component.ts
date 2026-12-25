import { Component, OnInit } from '@angular/core';
import { HrmserviceService } from 'src/app/hrmservice.service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-employee-payroll',
  templateUrl: './employee-payroll.component.html',
  styleUrls: ['./employee-payroll.component.css']
})
export class EmployeePayrollComponent implements OnInit {
  months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  years: number[] = [];
  selectedMonth!: number;
  selectedYear!: number;

  data: any = null;
  message = '';
  isLoading = false;
  earnings: { label: string; amount: number }[] = [];
  deductions: { label: string; amount: number }[] = [];
  shownMonth!: number;
  shownYear!: number;

  constructor(private service: HrmserviceService, private router: Router, private route: ActivatedRoute) { }

  ngOnInit() {
    const today = new Date();
    const last = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    this.selectedMonth = last.getMonth() + 1;
    this.selectedYear = last.getFullYear();
    this.years = Array.from({ length: 5 }, (_, i) => today.getFullYear() - i);
    this.loadPayroll();
  }

  loadPayroll() {
    this.isLoading = true;
    this.data = null;
    this.message = '';
    this.shownMonth = Number(this.selectedMonth);
    this.shownYear = Number(this.selectedYear);

    this.service.post('employee/my-payroll', {
      year: Number(this.selectedYear),
      month: Number(this.selectedMonth)
    }).subscribe({
      next: (res: any) => {
        this.isLoading = false;
        if (res.status !== 'success') {
          this.message = res.message;
          return;
        }
        this.data = res;
        this.buildRows(res);
      },
      error: () => {
        this.isLoading = false;
        this.message = 'Unable to load payroll. Please try again.';
      }
    });
  }

  private buildRows(res: any) {
    const p = res.payroll;
    const n = (v: any) => Number(v ?? 0);
    const isJob = n(p.is_non_time_based) === 1;
    const isHourly = !isJob && (n(p.total_hours) > 0 || n(p.present_day_hrs_salary) > 0);
    const added = res.expenses.filter((e: any) => n(e.expense_amount) > 0)
      .reduce((s: number, e: any) => s + n(e.expense_amount), 0);
    const cut = res.expenses.filter((e: any) => n(e.expense_amount) < 0)
      .reduce((s: number, e: any) => s - n(e.expense_amount), 0);

    const base = isJob
      ? [{ label: 'Job Amount', amount: n(p.job_amount) }]
      : isHourly
        ? [{ label: 'Present Day Hours Salary', amount: n(p.present_day_hrs_salary) },
        { label: 'Overtime', amount: n(p.overtime_amount) }]
        : [{ label: 'Monthly Salary', amount: n(p.basic_salary) }];

    this.earnings = [
      ...base,
      { label: 'Holiday Pay', amount: n(p.default_holiday_pay) },
      { label: 'Miscellaneous Expenses', amount: added },
      { label: 'Bonus', amount: n(p.bonus_amount) },
      { label: 'Incentive', amount: n(p.incentive_amount) },
    ].filter(r => r.amount !== 0);

    this.deductions = [
      { label: 'Professional Tax', amount: n(p.total_tax_deduction) },
      { label: 'PF Employee', amount: n(p.pf_employee_deduction) },
      { label: 'PF Employer', amount: n(p.pf_employer_contribution) },
      { label: 'ESIC', amount: n(p.esic_deduction) },
      { label: 'Advance EMI', amount: n(p.adv_deduction) },
      { label: 'Leave Without Pay', amount: n(p.leave_without_pay_amount) },
      { label: 'Miscellaneous Deductions', amount: cut },
      { label: 'Other Deduction', amount: n(res.other_deduction) },
    ].filter(r => r.amount !== 0);
  }

  viewAttendance() {
    this.router.navigate(['../employee-verified-attendance'], {
      relativeTo: this.route,
      queryParams: { month: this.shownMonth, year: this.shownYear }
    });
  }

  get hasExtraEntries(): boolean {
    return !!this.data && (this.data.expenses.length > 0
      || this.data.misc_overtime.length > 0
      || this.data.helper_hours.length > 0);
  }
}