/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useMemo, useCallback } from 'react'
import Home from './pages/Home'
import EnterName from './pages/EnterName'
import Lobby from './pages/Lobby'
import RoleReveal from './pages/RoleReveal'
import VoteCategory from './pages/VoteCategory'
import GameRound from './pages/GameRound'
import EmergencyMeeting from './pages/EmergencyMeeting'
import Results from './pages/Results'
import { PAGES } from './constants/pages'
import { DEFAULT_CATEGORY, TOTAL_ROUNDS } from './constants/gameConfig'
import {
  createLobby,
  joinLobby,
  getLobby,
  toggleReady,
  startGame,
  callEmergencyMeeting,
  submitMeetingVote,
  resolveMeeting,
  completeMeeting,
  setCategory,
  completeRound,
  playAgain,
} from './services/gameApi'
import { savePlayerSession, loadPlayerSession, clearPlayerSession } from './services/lobbyService'

const FIRST_ROUND = 1
const WINNER_CIVILIANS = 'civilians'

const SYNC_PAGES = new Set([
  PAGES.LOBBY,
  PAGES.ROLE_REVEAL,
  PAGES.VOTE_CATEGORY,
  PAGES.GAME_ROUND,
  PAGES.EMERGENCY_MEETING,
  PAGES.RESULTS,
])

function App() {
  const [page, setPage] = useState(PAGES.HOME)

  const [pendingLobbyId, setPendingLobbyId] = useState('')
  const [joinError, setJoinError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const [lobbyCode, setLobbyCode] = useState('')
  const [players, setPlayers] = useState([])
  const [hostId, setHostId] = useState('')
  const [myPlayerId, setMyPlayerId] = useState('')
  const [starting, setStarting] = useState(false)
  const [myRole, setMyRole] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [allRoles, setAllRoles] = useState({})
  const [winner, setWinner] = useState(null)
  const [round, setRound] = useState(FIRST_ROUND)
  const [remountKey, setRemountKey] = useState(0)
  const [lobbyPhase, setLobbyPhase] = useState('lobby')
  const [meeting, setMeeting] = useState(null)

  const applyLobbyToState = useCallback(
    (lobby, playerIdHint) => {
      if (!lobby) return

      const resolvedPlayerId = playerIdHint || myPlayerId
      setLobbyCode(lobby.code || '')
      setHostId(lobby.hostId || '')
      setPlayers(lobby.players || [])
      setAllRoles(lobby.roles || {})
      setWinner(lobby.winner || null)
      setLobbyPhase(lobby.phase || 'lobby')
      setMeeting(lobby.meeting || null)

      if (typeof lobby.round === 'number') {
        setRound(lobby.round)
      }

      if (lobby.selectedCategory) {
        setSelectedCategory(lobby.selectedCategory)
      }

      if (resolvedPlayerId) {
        setMyRole((lobby.roles || {})[resolvedPlayerId] || null)
      }
    },
    [myPlayerId]
  )

  const refreshLobby = useCallback(async () => {
    if (!lobbyCode) return

    try {
      const data = await getLobby(lobbyCode)
      applyLobbyToState(data.lobby)
      setSubmitError('')
    } catch {
      // keep UI stable if a transient request fails
    }
  }, [lobbyCode, applyLobbyToState])

  useEffect(() => {
    const session = loadPlayerSession()
    if (!session?.lobbyCode || !session?.playerId) return

    let active = true

    getLobby(session.lobbyCode)
      .then((data) => {
        if (!active) return

        setMyPlayerId(session.playerId)
        applyLobbyToState(data.lobby, session.playerId)

        if (data.lobby?.phase === 'meeting') {
          setPage(PAGES.EMERGENCY_MEETING)
          return
        }

        if (data.lobby?.phase === 'inGame') {
          setPage(PAGES.ROLE_REVEAL)
        } else {
          setPage(PAGES.LOBBY)
        }
      })
      .catch(() => {
        clearPlayerSession()
      })

    return () => {
      active = false
    }
  }, [applyLobbyToState])

  useEffect(() => {
    if (!lobbyCode || !myPlayerId) return

    const url = `/api/lobbies/${encodeURIComponent(lobbyCode)}/leave`

    const handlePageHide = () => {
      const payload = JSON.stringify({ playerId: myPlayerId })

      try {
        if (navigator.sendBeacon) {
          const blob = new Blob([payload], { type: 'application/json' })
          navigator.sendBeacon(url, blob)
          return
        }
      } catch {
        // fallback below
      }

      try {
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        })
      } catch {
        // ignore unload errors
      }
    }

    window.addEventListener('pagehide', handlePageHide)

    return () => {
      window.removeEventListener('pagehide', handlePageHide)
    }
  }, [lobbyCode, myPlayerId])

  useEffect(() => {
    if (!lobbyCode || !SYNC_PAGES.has(page)) return

    refreshLobby()
    const timer = setInterval(refreshLobby, 1500)
    return () => clearInterval(timer)
  }, [lobbyCode, page, refreshLobby])

  useEffect(() => {
    if (!lobbyCode) return

    if (winner && page !== PAGES.RESULTS) {
      setPage(PAGES.RESULTS)
      return
    }

    if (lobbyPhase === 'meeting' && page !== PAGES.EMERGENCY_MEETING) {
      setPage(PAGES.EMERGENCY_MEETING)
      return
    }

    if (lobbyPhase === 'inGame' && page === PAGES.LOBBY) {
      setPage(PAGES.ROLE_REVEAL)
      return
    }

    if (lobbyPhase === 'inGame' && page === PAGES.EMERGENCY_MEETING) {
      setRemountKey((prev) => prev + 1)
      setPage(PAGES.GAME_ROUND)
      return
    }

    const activePages = [
      PAGES.ROLE_REVEAL,
      PAGES.VOTE_CATEGORY,
      PAGES.GAME_ROUND,
      PAGES.EMERGENCY_MEETING,
      PAGES.RESULTS,
    ]

    if (lobbyPhase === 'lobby' && activePages.includes(page)) {
      setRemountKey((prev) => prev + 1)
      setPage(PAGES.LOBBY)
    }
  }, [lobbyCode, lobbyPhase, winner, page])

  useEffect(() => {
    if (!lobbyCode || !myPlayerId || players.length === 0) return

    const stillInLobby = players.some((player) => player.id === myPlayerId)
    if (!stillInLobby) {
      clearPlayerSession()
      setSubmitError('You were removed from the room.')
      setPage(PAGES.HOME)
      setLobbyCode('')
      setMyPlayerId('')
      setPlayers([])
      setHostId('')
      setMyRole(null)
      setMeeting(null)
      setLobbyPhase('lobby')
    }
  }, [lobbyCode, myPlayerId, players])

  const handleCreateGame = () => {
    setPendingLobbyId('')
    setJoinError('')
    setSubmitError('')
    setPage(PAGES.ENTER_NAME_CREATE)
  }

  const handleJoinGame = (nextLobbyId) => {
    setPendingLobbyId(nextLobbyId)
    setJoinError('')
    setSubmitError('')
    setPage(PAGES.ENTER_NAME_JOIN)
  }

  const handleClearJoinError = () => setJoinError('')

  const handleBackToHome = () => {
    setPage(PAGES.HOME)
    setSubmitError('')
  }

  const handleSubmitName = async (name) => {
    const trimmedName = name?.trim()

    if (!trimmedName) {
      setSubmitError('Name cannot be empty')
      return
    }

    setSubmitting(true)
    setSubmitError('')

    try {
      const isCreate = page === PAGES.ENTER_NAME_CREATE

      if (isCreate) {
        const data = await createLobby(trimmedName)
        setMyPlayerId(data.playerId)
        applyLobbyToState(data.lobby, data.playerId)
        savePlayerSession({ lobbyCode: data.lobby?.code, playerId: data.playerId, name: trimmedName })
        setPage(PAGES.LOBBY)
      } else {
        if (!pendingLobbyId) {
          setSubmitError('No lobby ID provided')
          return
        }

        const data = await joinLobby(pendingLobbyId, trimmedName)
        setMyPlayerId(data.playerId)
        applyLobbyToState(data.lobby, data.playerId)
        savePlayerSession({ lobbyCode: data.lobby?.code, playerId: data.playerId, name: trimmedName })
        setPage(PAGES.LOBBY)
      }
    } catch (error) {
      setSubmitError(error.message || 'Could not submit name')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleReady = async () => {
    if (!lobbyCode || !myPlayerId) return

    try {
      const data = await toggleReady(lobbyCode, myPlayerId)
      applyLobbyToState(data.lobby)
      setSubmitError('')
    } catch (error) {
      setSubmitError(error.message || 'Could not update ready state')
    }
  }

  const handleStartGame = async () => {
    if (starting || !lobbyCode || !myPlayerId) return

    setStarting(true)
    setSubmitError('')

    try {
      const data = await startGame(lobbyCode, myPlayerId)
      applyLobbyToState(data.lobby, myPlayerId)
      setMyRole(data.myRole || null)
      setRound(FIRST_ROUND)
      setRemountKey(0)
      setPage(PAGES.ROLE_REVEAL)
    } catch (error) {
      setSubmitError(error.message || 'Could not start game')
      setPage(PAGES.LOBBY)
    } finally {
      setStarting(false)
    }
  }

  const handleRoleRevealComplete = useCallback(() => {
    setPage(PAGES.VOTE_CATEGORY)
  }, [])

  const handleVoteComplete = useCallback(
    async (category) => {
      const finalCategory = category || DEFAULT_CATEGORY
      const amHost = myPlayerId !== '' && myPlayerId === hostId
      let resolvedCategory = finalCategory

      try {
        if (lobbyCode) {
          if (amHost) {
            const data = await setCategory(lobbyCode, finalCategory)
            applyLobbyToState(data.lobby)
            resolvedCategory = data.lobby?.selectedCategory || finalCategory
          } else {
            const data = await getLobby(lobbyCode)
            applyLobbyToState(data.lobby)
            resolvedCategory = data.lobby?.selectedCategory || finalCategory
          }
        }
      } catch {
        // continue with local flow even if category sync fails once
      }

      setSelectedCategory(resolvedCategory)
      setPage(PAGES.GAME_ROUND)
    },
    [lobbyCode, myPlayerId, hostId, applyLobbyToState]
  )

  const handleEmergencyMeeting = useCallback(async () => {
    if (!lobbyCode || !myPlayerId) return

    try {
      const data = await callEmergencyMeeting(lobbyCode, myPlayerId)
      applyLobbyToState(data.lobby)
      setSubmitError('')
      setPage(PAGES.EMERGENCY_MEETING)
    } catch (error) {
      setSubmitError(error.message || 'Could not start emergency meeting')
    }
  }, [lobbyCode, myPlayerId, applyLobbyToState])

  const handleMeetingVote = useCallback(
    async (targetId) => {
      if (!lobbyCode || !myPlayerId) return
      const data = await submitMeetingVote(lobbyCode, myPlayerId, targetId)
      applyLobbyToState(data.lobby)
    },
    [lobbyCode, myPlayerId, applyLobbyToState]
  )

  const handleMeetingTimeUp = useCallback(async () => {
    if (!lobbyCode || !myPlayerId) return

    try {
      const data = await resolveMeeting(lobbyCode, myPlayerId)
      applyLobbyToState(data.lobby)
    } catch {
      // best-effort resolve
    }
  }, [lobbyCode, myPlayerId, applyLobbyToState])

  const handleMeetingComplete = useCallback(async () => {
    try {
      if (lobbyCode && myPlayerId) {
        const data = await completeMeeting(lobbyCode, myPlayerId)
        applyLobbyToState(data.lobby)

        if (data.lobby?.winner) {
          setPage(PAGES.RESULTS)
          return
        }
      }
    } catch (error) {
      setSubmitError(error.message || 'Could not complete meeting')
    }

    setRemountKey((prev) => prev + 1)
    setPage(PAGES.GAME_ROUND)
  }, [lobbyCode, myPlayerId, applyLobbyToState])

  const handleAllTestsPassed = useCallback(async () => {
    try {
      if (lobbyCode) {
        const data = await completeRound(lobbyCode, round)
        applyLobbyToState(data.lobby)

        if (data.lobby?.winner) {
          setPage(PAGES.RESULTS)
          return
        }

        return
      }
    } catch {
      // fallback below
    }

    const nextRound = round + 1
    if (nextRound > TOTAL_ROUNDS) {
      setWinner(WINNER_CIVILIANS)
      setPage(PAGES.RESULTS)
      return
    }

    setRound(nextRound)
  }, [lobbyCode, applyLobbyToState, round])

  const handlePlayAgain = useCallback(async () => {
    if (!lobbyCode || !myPlayerId) {
      setPage(PAGES.HOME)
      return
    }

    try {
      const data = await playAgain(lobbyCode)
      applyLobbyToState(data.lobby, myPlayerId)
      setMyRole(null)
      setWinner(null)
      setSubmitError('')
      setRemountKey((prev) => prev + 1)
      setPage(PAGES.LOBBY)
    } catch (error) {
      setSubmitError(error.message || 'Could not start a new match')
    }
  }, [lobbyCode, myPlayerId, applyLobbyToState])

  const isHost = myPlayerId !== '' && myPlayerId === hostId
  const myPlayer = players.find((player) => player.id === myPlayerId)
  const isReady = myPlayer?.isReady ?? false

  const displayPlayers = useMemo(
    () =>
      players.map((player) => ({
        ...player,
        isHost: player.id === hostId,
        isYou: player.id === myPlayerId,
      })),
    [players, hostId, myPlayerId]
  )

  return (
    <>
      {page === PAGES.HOME && (
        <Home
          onCreateGame={handleCreateGame}
          onJoinGame={handleJoinGame}
          joinError={joinError}
          onClearJoinError={handleClearJoinError}
        />
      )}

      {page === PAGES.ENTER_NAME_CREATE && (
        <EnterName
          mode="create"
          onBack={handleBackToHome}
          onSubmitName={handleSubmitName}
          submitting={submitting}
          submitError={submitError}
        />
      )}

      {page === PAGES.ENTER_NAME_JOIN && (
        <EnterName
          mode="join"
          onBack={handleBackToHome}
          onSubmitName={handleSubmitName}
          submitting={submitting}
          submitError={submitError}
        />
      )}

      {page === PAGES.LOBBY && (
        <Lobby
          lobbyCode={lobbyCode}
          players={displayPlayers}
          isHost={isHost}
          isReady={isReady}
          onToggleReady={handleToggleReady}
          onStartGame={handleStartGame}
          starting={starting}
          actionError={submitError}
        />
      )}

      {page === PAGES.ROLE_REVEAL && (
        <RoleReveal role={myRole} onRevealComplete={handleRoleRevealComplete} />
      )}

      {page === PAGES.VOTE_CATEGORY && (
        <VoteCategory
          myPlayerId={myPlayerId}
          onVoteComplete={handleVoteComplete}
        />
      )}

      {page === PAGES.GAME_ROUND && (
        <GameRound
          key={`${round}-${remountKey}`}
          lobbyCode={lobbyCode}
          myPlayerId={myPlayerId}
          myPlayerName={myPlayer?.name || 'You'}
          myRole={myRole || 'civilian'}
          category={selectedCategory}
          players={displayPlayers}
          round={round}
          onEmergencyCall={handleEmergencyMeeting}
          onAllTestsPassed={handleAllTestsPassed}
        />
      )}

      {page === PAGES.EMERGENCY_MEETING && (
        <EmergencyMeeting
          lobbyCode={lobbyCode}
          round={round}
          players={displayPlayers}
          meeting={meeting}
          myPlayerId={myPlayerId}
          myPlayerName={myPlayer?.name || 'You'}
          myPlayerColor={myPlayer?.color || '#D9534F'}
          allRoles={allRoles}
          onVote={handleMeetingVote}
          onTimeUp={handleMeetingTimeUp}
          onMeetingComplete={handleMeetingComplete}
        />
      )}

      {page === PAGES.RESULTS && (
        <Results
          winner={winner}
          players={displayPlayers}
          allRoles={allRoles}
          onPlayAgain={handlePlayAgain}
        />
      )}

      {!Object.values(PAGES).includes(page) && (
        <p className="font-pixel text-pixel-red text-center mt-10">
          Unknown page: "{page}"
        </p>
      )}
    </>
  )
}

export default App
