export interface User {
  id: string;
  username: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

export type UserDto = User;
