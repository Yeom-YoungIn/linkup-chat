import { describe, expect, it } from '@jest/globals';

import { PresenceService } from './presence.service';

describe('PresenceService', () => {
  it('keeps a user online until the last socket disconnects', () => {
    const service = new PresenceService();

    expect(service.connect(1, 'socket-a')).toBe(true);
    expect(service.connect(1, 'socket-b')).toBe(false);
    expect(service.joinRoom(1, 'socket-a', 10)).toBe(true);
    expect(service.joinRoom(1, 'socket-b', 10)).toBe(false);

    expect(service.disconnect(1, 'socket-a')).toEqual({
      offline: false,
      rooms: [10],
      typingRooms: [],
    });
    expect(service.disconnect(1, 'socket-b')).toEqual({
      offline: true,
      rooms: [10],
      typingRooms: [],
    });
  });

  it('clears typing rooms on disconnect', () => {
    const service = new PresenceService();

    service.connect(1, 'socket-a');
    service.joinRoom(1, 'socket-a', 10);
    service.startTyping('socket-a', 10);

    expect(service.disconnect(1, 'socket-a')).toEqual({
      offline: true,
      rooms: [10],
      typingRooms: [10],
    });
  });

  it('reports a room offline only after the last tab leaves it', () => {
    const service = new PresenceService();

    service.connect(1, 'socket-a');
    service.connect(1, 'socket-b');
    service.joinRoom(1, 'socket-a', 10);
    service.joinRoom(1, 'socket-b', 10);

    expect(service.leaveRoom(1, 'socket-a', 10)).toBe(false);
    expect(service.leaveRoom(1, 'socket-b', 10)).toBe(true);
  });
});
