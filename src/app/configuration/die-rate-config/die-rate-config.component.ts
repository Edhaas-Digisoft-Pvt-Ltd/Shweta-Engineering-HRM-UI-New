import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ColDef } from 'ag-grid-community';
import * as bootstrap from 'bootstrap';
import { ToastrService } from 'ngx-toastr';
import { HrmserviceService } from 'src/app/hrmservice.service';

@Component({
  selector: 'app-die-rate-config',
  templateUrl: './die-rate-config.component.html',
  styleUrls: ['./die-rate-config.component.css']
})
export class DieRateConfigComponent implements OnInit {
  rowData: any = [];
  selectedRowData: any;
  EditDieRateForm!: FormGroup;
  isEditSubmitted = false;
  searchText = '';
  filteredRows: any[] = [];

  // grid columns: Die Number + one rate column for every operation (comes from the API) + Action
  columnDefs: ColDef[] = [];

  hourRateForm!: FormGroup;
  isHourRateSubmitted = false;
  isSavingHourRate = false;

  public defaultColDef: ColDef = {
    editable: false,
    flex: 1,
    resizable: true,
  };

  constructor(private fb: FormBuilder, private service: HrmserviceService, private toastr: ToastrService) { }

  ngOnInit() {
    this.EditDieRateForm = this.fb.group({
      die_number: [{ value: '', disabled: true }],
      rates: this.fb.array([]),
    });

    this.hourRateForm = this.fb.group({
      rate_per_hr: ['', [Validators.required, Validators.min(0.01), Validators.max(100000)]],
    });

    this.buildColumns([]);
    this.getDieRateData();
  }

  get ratesArray(): FormArray {
    return this.EditDieRateForm.get('rates') as FormArray;
  }

  private buildColumns(operations: any[]) {
    const rateColumns: ColDef[] = operations.map((op: any) => ({
      headerName: `${op.operation_name} Rate`,
      colId: `op_${op.operation_id}`,
      sortable: true,
      filter: true,
      valueGetter: (params: any) => {
        const rate = params.data?.rates?.find((r: any) => r.operation_id === op.operation_id);
        return rate ? Number(rate.die_rate) : 0;
      },
      valueFormatter: (params: any) => Number(params.value ?? 0).toFixed(2),
    }));

    this.columnDefs = [
      { headerName: 'Die Number', field: 'die_number', sortable: true, filter: true },
      ...rateColumns,
      {
        headerName: 'Action',
        sortable: false,
        filter: false,
        cellRenderer: () =>
          `<button type="button" class="btn btn-sm mb-1 edit-btn" style="background-color:#C8E3FF">
          <i class="bi bi-pencil"></i>
          </button>`,
        onCellClicked: (params) => {
          const target = params.event?.target as HTMLElement;
          if (target?.closest('.edit-btn')) {
            this.openEditModal(params.data);
          }
        }
      },
    ];
  }

  getDieRateData() {
    this.service.post('fetch-die-rate', {}).subscribe(
      (res: any) => {
        if (res.status === 'success') {
          this.buildColumns(res.operations || []);
          this.rowData = res.data;
          this.applyFilter();
        }
      },
      (error) => console.error(error)
    );
  }

  openEditModal(rowData: any) {
    this.selectedRowData = rowData;
    this.isEditSubmitted = false;

    this.EditDieRateForm.patchValue({ die_number: rowData.die_number });

    // one rate input for every operation (a new operation added in the master shows up here automatically)
    this.ratesArray.clear();
    (rowData.rates || []).forEach((r: any) => {
      this.ratesArray.push(this.fb.group({
        operation_id: [r.operation_id],
        operation_name: [r.operation_name],
        die_rate: [r.die_rate, [Validators.required, Validators.min(0)]],
      }));
    });

    const modalElement = document.getElementById('editdieratemodal');
    if (modalElement) {
      (bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement)).show();
    }
  }

  editDieRate() {
    this.isEditSubmitted = true;

    if (!this.EditDieRateForm.valid) {
      this.toastr.error('Please enter a valid die rate!!');
      return;
    }

    const payload = {
      die_id: this.selectedRowData.die_id,
      rates: this.ratesArray.value.map((r: any) => ({
        operation_id: r.operation_id,
        die_rate: r.die_rate
      }))
    };

    this.service.post('edit-die-rate', payload).subscribe(
      () => {
        this.toastr.success('Die rate updated successfully');
        this.closeModal();
        this.getDieRateData();
      },
      () => this.toastr.error('Failed to update die rate')
    );
  }

  closeModal() {
    const modalElement = document.getElementById('editdieratemodal');
    if (modalElement) {
      bootstrap.Modal.getInstance(modalElement)?.hide();
    }
  }

  applyFilter() {
    const text = this.searchText.trim().toLowerCase();

    this.filteredRows = !text
      ? [...this.rowData]
      : this.rowData.filter((row: any) =>
        (row.die_number ?? '').toString().toLowerCase().includes(text)
      );
  }

  openHourRateModal() {
    this.isHourRateSubmitted = false;
    this.hourRateForm.reset({ rate_per_hr: '' });

    this.service.post('fetch-hour-rate', {}).subscribe(
      (res: any) => {
        this.hourRateForm.patchValue({ rate_per_hr: res.rate_per_hr || '' });
        const el = document.getElementById('hourratemodal');
        if (el) {
          (bootstrap.Modal.getInstance(el) || new bootstrap.Modal(el)).show();
        }
      },
      () => this.toastr.error('Failed to load hour rate')
    );
  }

  updateHourRate() {
    this.isHourRateSubmitted = true;
    if (this.hourRateForm.invalid) {
      this.toastr.error('Please enter a valid hour rate!!');
      return;
    }

    this.isSavingHourRate = true;
    this.service.post('update-hour-rate', this.hourRateForm.value).subscribe(
      () => {
        this.isSavingHourRate = false;
        this.toastr.success('Hour rate updated successfully');
        const el = document.getElementById('hourratemodal');
        if (el) bootstrap.Modal.getInstance(el)?.hide();
      },
      () => {
        this.isSavingHourRate = false;
        this.toastr.error('Failed to update hour rate');
      }
    );
  }
}
