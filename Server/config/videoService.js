export const VIDEO_SERVICE = Object.freeze({
  provider: 'jitsi',
  // Jitsi Meet needs no API key. Link pattern uses appointment id + random suffix.
  baseUrl: 'https://meet.jit.si',
  roomPrefix: 'propvista',
});

export const generateVideoLink = (appointmentId) => {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `${VIDEO_SERVICE.baseUrl}/${VIDEO_SERVICE.roomPrefix}-${appointmentId}-${suffix}`;
};
