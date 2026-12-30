const rooms = new Map<symbol, number>();

let most = $state(0);

export function shareRoom(owner: symbol, room: number) {
  if (room > 0) rooms.set(owner, room);
  else rooms.delete(owner);
  most = Math.max(0, ...rooms.values());
}

export const takenRoom = () => most;
