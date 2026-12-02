"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMeetingIo = registerMeetingIo;
exports.getMeetingIo = getMeetingIo;
exports.emitToMeetingRoom = emitToMeetingRoom;
let mainIo = null;
function registerMeetingIo(io) {
    mainIo = io;
}
function getMeetingIo() {
    return mainIo;
}
function emitToMeetingRoom(meetingCode, event, payload) {
    if (!mainIo || !meetingCode)
        return;
    mainIo.to(meetingCode).emit(event, payload);
}
//# sourceMappingURL=attendance.socket.js.map