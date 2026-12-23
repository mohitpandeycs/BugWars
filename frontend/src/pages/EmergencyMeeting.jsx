/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import PlayerRow from '../components/PlayerRow'
import ChatBox from '../components/ChatBox'
import Timer from '../components/Timer'
import Button from '../components/Button'
import { MEETING_DURATION_SECONDS, SKIP_VOTE, EJECTION_REVEAL_DURATION_MS } from '../constants/gameConfig'
import { createRoundSync, loadRoundSnapshot, saveRoundSnapshot } from '../services/multiplayerSync'

function normalizeIncomingMessages(input) {
    if (!Array.isArray(input)) return []
    return input
        .filter((message) => message && typeof message.text === 'string')
        .map((message) => ({
            id: message.id || crypto.randomUUID(),
            sender: message.sender || 'Player',
            text: message.text,
            color: message.color || '#5C4324',
        }))
}

function dedupeById(messages) {
    const seen = new Set()
    const output = []

    messages.forEach((message) => {
        if (!message?.id || seen.has(message.id)) return
        seen.add(message.id)
        output.push(message)
    })

    return output
}

function EmergencyMeeting({
    lobbyCode = '',
    round = 1,
    players = [],
    meeting = null,
    myPlayerId = '',
    myPlayerName = 'You',
    myPlayerColor = '#D9534F',
    allRoles = {},
    onVote,
    onTimeUp,
    onMeetingComplete,
}) {
    const storedSnapshot = useMemo(
        () => loadRoundSnapshot({ roomCode: lobbyCode, round, fallback: null }),
        [lobbyCode, round]
    )

    const initialMessages =
        storedSnapshot && storedSnapshot.taskId
            ? normalizeIncomingMessages(storedSnapshot.messages)
            : []

    const [messages, setMessages] = useState(initialMessages)
    const [submittingVote, setSubmittingVote] = useState(false)
    const [result, setResult] = useState(null)

    const hasCompletedRef = useRef(false)
    const syncRef = useRef(null)
    const messagesRef = useRef(initialMessages)

    const activePlayers = useMemo(() => players.filter((p) => p.isActive), [players])
    const activePlayerIds = useMemo(() => activePlayers.map((p) => p.id), [activePlayers])
    const votes = useMemo(() => meeting?.votes ?? {}, [meeting?.votes])

    const myVote = votes[myPlayerId]
    const hasVoted = myVote !== undefined || submittingVote
    const votesCastCount = activePlayerIds.filter((id) => votes[id] !== undefined).length

    const voteCounts = useMemo(() => {
        const counts = {}
        Object.values(votes).forEach((targetId) => {
            counts[targetId] = (counts[targetId] || 0) + 1
        })
        return counts
    }, [votes])

    useEffect(() => {
        if (!meeting?.result) return

        const ejectedId = meeting.result.ejectedId || null
        const ejectedPlayer = ejectedId ? players.find((p) => p.id === ejectedId) : null
        const ejectedRole = ejectedId ? allRoles[ejectedId] ?? 'civilian' : null

        setResult((prev) => prev || { ejectedId, ejectedPlayer, ejectedRole })
    }, [meeting, players, allRoles])

    useEffect(() => {
        messagesRef.current = messages
    }, [messages])

    useEffect(() => {
        if (!lobbyCode || !myPlayerId) return

        const sync = createRoundSync({ roomCode: lobbyCode, round, playerId: myPlayerId })
        syncRef.current = sync

        const unsubscribe = sync.subscribe((event) => {
            const payload = event?.payload || {}

            if (event.type === 'chat-message' && payload.message) {
                setMessages((prev) => dedupeById([...prev, payload.message]).slice(-120))
            }

            if (event.type === 'sync-state' && Array.isArray(payload.messages)) {
                setMessages((prev) => dedupeById([...prev, ...normalizeIncomingMessages(payload.messages)]).slice(-120))
            }

            if (event.type === 'sync-request') {
                sync.publish('sync-state', {
                    messages: messagesRef.current,
                })
            }
        })

        sync.publish('sync-request', {})

        return () => {
            unsubscribe()
            sync.close()
            if (syncRef.current === sync) {
                syncRef.current = null
            }
        }
    }, [lobbyCode, round, myPlayerId])

    useEffect(() => {
        if (!lobbyCode) return

        const existingSnapshot = loadRoundSnapshot({ roomCode: lobbyCode, round, fallback: {} }) || {}

        saveRoundSnapshot({
            roomCode: lobbyCode,
            round,
            snapshot: {
                ...existingSnapshot,
                messages: dedupeById(messages).slice(-120),
            },
        })
    }, [lobbyCode, round, messages])

    const handleVote = async (targetId) => {
        if (hasVoted || !myPlayerId || result) return
        if (targetId !== SKIP_VOTE && targetId === myPlayerId) return

        try {
            setSubmittingVote(true)
            await onVote?.(targetId)
        } finally {
            setSubmittingVote(false)
        }
    }

    useEffect(() => {
        if (!meeting || result || !activePlayerIds.length) return

        const everyoneVoted = activePlayerIds.every((id) => votes[id] !== undefined)
        if (everyoneVoted) {
            onTimeUp?.()
        }
    }, [meeting, result, activePlayerIds, votes, onTimeUp])

    const handleTimeUp = useCallback(() => {
        onTimeUp?.()
    }, [onTimeUp])

    useEffect(() => {
        if (!result || hasCompletedRef.current) return
        hasCompletedRef.current = true

        const timer = setTimeout(() => {
            onMeetingComplete?.()
        }, EJECTION_REVEAL_DURATION_MS)

        return () => clearTimeout(timer)
    }, [result, onMeetingComplete])

    const handleSendMessage = async (text) => {
        const message = {
            id: crypto.randomUUID(),
            sender: myPlayerName,
            text,
            color: myPlayerColor,
        }

        setMessages((prev) => dedupeById([...prev, message]).slice(-120))

        syncRef.current?.publish('chat-message', {
            message,
        })
    }

    if (result) {
        const wasNoOne = !result.ejectedPlayer

        return (
            <div className="min-h-screen bg-pixel-cream-dark flex flex-col items-center justify-center gap-4 p-4 text-center">
                <h1 className="font-pixel text-pixel-orange text-lg sm:text-xl">
                    {wasNoOne ? 'NO ONE WAS EJECTED' : `${result.ejectedPlayer.name} WAS EJECTED`}
                </h1>

                {!wasNoOne && (
                    <p
                        className={`font-pixel text-base ${result.ejectedRole === 'imposter' ? 'text-pixel-red' : 'text-pixel-green'
                            }`}
                    >
                        {result.ejectedRole === 'imposter' ? 'They were the IMPOSTER!' : 'They were a CIVILIAN.'}
                    </p>
                )}

                {wasNoOne && (
                    <p className="font-pixel text-xs text-pixel-ink max-w-xs">
                        The vote was tied, or the majority chose to skip.
                    </p>
                )}

                <p className="font-pixel text-[10px] text-pixel-green" role="status">
                    Continuing...
                </p>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-pixel-cream-dark flex flex-col p-2 sm:p-4 gap-3">
            <header className="flex flex-col items-center gap-1 bg-pixel-red border-4 border-pixel-brown-dark px-4 py-3">
                <h1 className="font-pixel text-sm sm:text-base text-white">EMERGENCY MEETING</h1>
                <p className="font-pixel text-[10px] text-white/90">
                    Meeting called by {meeting?.callerName || 'A player'}
                </p>
                <Timer startSeconds={MEETING_DURATION_SECONDS} onComplete={handleTimeUp} />
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1">
                <section aria-label="Vote for the imposter" className="flex flex-col gap-2">
                    <p className="font-pixel text-xs text-pixel-ink">Who is the Imposter?</p>

                    {activePlayers.length === 0 ? (
                        <p className="font-pixel text-[10px] text-pixel-brown/60">No active players</p>
                    ) : (
                        activePlayers.map((p) => (
                            <PlayerRow
                                key={p.id}
                                name={p.name}
                                color={p.color}
                                isYou={p.isYou}
                                isHost={p.isHost}
                                voteCount={voteCounts[p.id] || null}
                                votedFor={myVote === p.id}
                                onClick={p.id === myPlayerId ? undefined : () => handleVote(p.id)}
                                disabled={hasVoted}
                            />
                        ))
                    )}

                    <Button
                        variant="outline"
                        onClick={() => handleVote(SKIP_VOTE)}
                        disabled={hasVoted}
                        aria-pressed={myVote === SKIP_VOTE}
                    >
                        {myVote === SKIP_VOTE ? 'SKIPPED ✔' : 'SKIP VOTE'}
                    </Button>

                    <p className="font-pixel text-[10px] text-pixel-green" role="status">
                        {votesCastCount}/{activePlayers.length} voted, waiting for others...
                    </p>
                </section>

                <section aria-label="Meeting chat">
                    <ChatBox messages={messages} onSendMessage={handleSendMessage} />
                </section>
            </div>
        </div>
    )
}

export default EmergencyMeeting
