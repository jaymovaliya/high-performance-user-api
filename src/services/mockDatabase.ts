import { User, CreateUserInput } from '../types';

const mockUsers: Map<number, User> = new Map([
    [1, { id: 1, name: 'John Doe', email: 'john@example.com' }],
    [2, { id: 2, name: 'Jane Smith', email: 'jane@example.com' }],
    [3, { id: 3, name: 'Alice Johnson', email: 'alice@example.com' }],
]);

let nextId = 4;

export async function getUserById(id: number): Promise<User | null> {
    return new Promise((resolve) => {
        setTimeout(() => {
            const user = mockUsers.get(id) ?? null;
            resolve(user);
        }, 200);
    });
}

export async function createUser(input: CreateUserInput): Promise<User> {
    return new Promise((resolve) => {
        setTimeout(() => {
            const newUser: User = {
                id: nextId++,
                name: input.name,
                email: input.email,
            };
            mockUsers.set(newUser.id, newUser);
            resolve(newUser);
        }, 200);
    });
}