export interface User {
  id: string;
  username: string;
  email: string;
  isActive: boolean;
  employeeId: string | null;
  employeeName: string | null;
  createdAt: string;
}

export type UserDto = User;
