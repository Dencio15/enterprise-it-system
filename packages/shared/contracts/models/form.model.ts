export type FormStatus = 'Draft' | 'PendingApproval' | 'Approved' | 'Rejected' | 'Completed';
export type FormType = 'hardware_request' | 'software_request' | 'leave_request' | 'custom';

export interface FormDto {
  id: string;
  type: FormType;
  title: string;
  status: FormStatus;
  payload: string;
  employeeId: string | null;
  employeeName: string | null;
  createdBy: string;
  approvalNote: string | null;
  approvedByName: string | null;
  requestedAt: string | null;
  decidedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettingsDto {
  gmailSender: string | null;
  hasAppPass: boolean;
}
