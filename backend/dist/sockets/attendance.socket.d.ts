import type { Server as SocketIOServer } from 'socket.io';
export declare function registerMeetingIo(io: SocketIOServer): void;
export declare function getMeetingIo(): SocketIOServer | null;
export declare function emitToMeetingRoom(meetingCode: string, event: string, payload: unknown): void;
//# sourceMappingURL=attendance.socket.d.ts.map