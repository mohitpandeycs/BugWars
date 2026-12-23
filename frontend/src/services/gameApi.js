const API_PREFIX = '/api'

async function request(path, options = {}) {
  const response = await fetch(`${API_PREFIX}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    keepalive: Boolean(options.keepalive),
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(payload.message || 'Request failed')
  }

  return payload
}

export function createLobby(name) {
  return request('/lobbies', {
    method: 'POST',
    body: { name },
  })
}

export function joinLobby(lobbyCode, name) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/join`, {
    method: 'POST',
    body: { name },
  })
}

export function getLobby(lobbyCode) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}`)
}

export function leaveLobby(lobbyCode, playerId, options = {}) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/leave`, {
    method: 'POST',
    body: { playerId },
    keepalive: Boolean(options.keepalive),
  })
}

export function toggleReady(lobbyCode, playerId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/toggle-ready`, {
    method: 'POST',
    body: { playerId },
  })
}

export function startGame(lobbyCode, playerId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/start`, {
    method: 'POST',
    body: { playerId },
  })
}

export function callEmergencyMeeting(lobbyCode, playerId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/emergency`, {
    method: 'POST',
    body: { playerId },
  })
}

export function submitMeetingVote(lobbyCode, playerId, targetId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/meeting-vote`, {
    method: 'POST',
    body: { playerId, targetId },
  })
}

export function resolveMeeting(lobbyCode, playerId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/meeting-resolve`, {
    method: 'POST',
    body: { playerId },
  })
}

export function completeMeeting(lobbyCode, playerId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/meeting-complete`, {
    method: 'POST',
    body: { playerId },
  })
}

export function setCategory(lobbyCode, category) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/category`, {
    method: 'POST',
    body: { category },
  })
}

export function submitMeetingResult(lobbyCode, ejectedId) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/meeting-result`, {
    method: 'POST',
    body: { ejectedId },
  })
}

export function completeRound(lobbyCode, expectedRound) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/round-complete`, {
    method: 'POST',
    body: { expectedRound },
  })
}

export function playAgain(lobbyCode) {
  return request(`/lobbies/${encodeURIComponent(lobbyCode)}/play-again`, {
    method: 'POST',
  })
}
