import { Injectable } from '@nestjs/common';

@Injectable()
export class PresenceService {
  private readonly socketsByUser = new Map<number, Set<string>>();
  private readonly roomsBySocket = new Map<string, Set<number>>();
  private readonly typingBySocket = new Map<string, Set<number>>();

  connect(userId: number, socketId: string): boolean {
    const sockets = this.socketsByUser.get(userId) ?? new Set<string>();
    const wasOffline = sockets.size === 0;
    sockets.add(socketId);
    this.socketsByUser.set(userId, sockets);
    return wasOffline;
  }

  disconnect(userId: number, socketId: string): { offline: boolean; rooms: number[]; typingRooms: number[] } {
    const sockets = this.socketsByUser.get(userId);
    if (sockets) {
      sockets.delete(socketId);
      if (sockets.size === 0) {
        this.socketsByUser.delete(userId);
      }
    }

    const rooms = [...(this.roomsBySocket.get(socketId) ?? [])];
    const typingRooms = [...(this.typingBySocket.get(socketId) ?? [])];
    this.roomsBySocket.delete(socketId);
    this.typingBySocket.delete(socketId);

    return {
      offline: !this.socketsByUser.has(userId),
      rooms,
      typingRooms,
    };
  }

  joinRoom(userId: number, socketId: string, roomId: number): boolean {
    const wasPresent = this.isUserInRoom(userId, roomId);
    const rooms = this.roomsBySocket.get(socketId) ?? new Set<number>();
    rooms.add(roomId);
    this.roomsBySocket.set(socketId, rooms);
    return !wasPresent;
  }

  leaveRoom(userId: number, socketId: string, roomId: number): boolean {
    this.roomsBySocket.get(socketId)?.delete(roomId);
    this.typingBySocket.get(socketId)?.delete(roomId);
    return !this.isUserInRoom(userId, roomId);
  }

  isSocketInRoom(socketId: string, roomId: number) {
    return this.roomsBySocket.get(socketId)?.has(roomId) ?? false;
  }

  startTyping(socketId: string, roomId: number) {
    const rooms = this.typingBySocket.get(socketId) ?? new Set<number>();
    rooms.add(roomId);
    this.typingBySocket.set(socketId, rooms);
  }

  stopTyping(socketId: string, roomId: number) {
    this.typingBySocket.get(socketId)?.delete(roomId);
  }

  private isUserInRoom(userId: number, roomId: number): boolean {
    const sockets = this.socketsByUser.get(userId);
    if (!sockets) {
      return false;
    }
    return [...sockets].some((socketId) => this.roomsBySocket.get(socketId)?.has(roomId));
  }
}
