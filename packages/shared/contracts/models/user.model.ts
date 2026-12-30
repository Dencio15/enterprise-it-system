export type Role = 'Admin' | 'HR' | 'ITStaff' | 'Viewer' | 'Agent';

export interface User {
  id: string;
  username: string;
  email: string;
  isActive: boolean;
  role: Role;
  employeeId: string | null;
  employeeName: string | null;
  createdAt: string;
}

export type UserDto = User;
