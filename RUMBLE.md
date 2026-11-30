# Rumble Rooftops
Original 3D party brawler inspired by physics arena games. Up to six fighters with host-authoritative physics and PeerJS rooms. Three arenas, bots, match scoring, jointed rigid bodies, knockout recovery, grabs and throws, ledge grabs, touch controls. No commercial assets.

Controls: WASD move; Space jump; J/K punches; Q/E hold to grab; Shift lift/climb; F throw; R headbutt. Host chooses arena, bot count and wins. Join with five uppercase letters. Internet access to the engine CDN and PeerJS service is required; WebGL must be enabled. Guests receive interpolated host snapshots. A closed or suspended host ends or pauses the room.

Implementation uses Three.js 0.160.1 and cannon-es 0.20.0. The physics and connection system require real device testing.