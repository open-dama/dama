package ws

import (
	"context"
	"encoding/json"
	"log"

	"dama/apps/api/internal/redisx"

	"github.com/google/uuid"
)

const (
	channelGame         = "dama:ws:game"
	channelMatchmaking  = "dama:ws:matchmaking"
	channelFeatureFlags = "dama:ws:feature_flags"
	channelUsers        = "dama:ws:users"
)

type redisEnvelope struct {
	Origin  string          `json:"origin"`
	Kind    string          `json:"kind"`
	GameID  string          `json:"game_id,omitempty"`
	UserIDs []string        `json:"user_ids,omitempty"`
	Payload json.RawMessage `json:"payload"`
}

func (h *Hub) AttachRedis(rdb *redisx.Client) {
	h.rdb = rdb
	if h.originID == "" {
		h.originID = uuid.NewString()
	}
}

func (h *Hub) StartRedisFanout(ctx context.Context) {
	if h.rdb == nil || !h.rdb.Ready() {
		return
	}
	pubsub := h.rdb.RDB.Subscribe(ctx, channelGame, channelMatchmaking, channelFeatureFlags, channelUsers)
	go func() {
		defer pubsub.Close()
		ch := pubsub.Channel()
		for {
			select {
			case <-ctx.Done():
				return
			case msg, ok := <-ch:
				if !ok {
					return
				}
				var env redisEnvelope
				if err := json.Unmarshal([]byte(msg.Payload), &env); err != nil {
					continue
				}
				if env.Origin != "" && env.Origin == h.originID {
					continue
				}
				var payload any
				if err := json.Unmarshal(env.Payload, &payload); err != nil {
					continue
				}
				switch msg.Channel {
				case channelGame:
					h.localBroadcastGame(env.GameID, payload)
				case channelMatchmaking:
					h.localBroadcastMatchmaking(payload)
				case channelFeatureFlags:
					h.localBroadcastFeatureFlags(payload)
				case channelUsers:
					h.localBroadcastToUsers(env.UserIDs, payload)
				}
			}
		}
	}()
	log.Println("ws: redis pub/sub fanout started")
}

func (h *Hub) publish(channel, kind, gameID string, payload any) {
	if h.rdb == nil || !h.rdb.Ready() {
		return
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return
	}
	env, err := json.Marshal(redisEnvelope{Origin: h.originID, Kind: kind, GameID: gameID, Payload: raw})
	if err != nil {
		return
	}
	// Local sockets already received the ply. Do not hold /move or the AI reply
	// on a remote Redis PUBLISH round trip; other replicas still get the fanout.
	go func(channel string, env []byte) {
		if err := h.rdb.RDB.Publish(context.Background(), channel, env).Err(); err != nil {
			log.Printf("ws redis publish: %v", err)
		}
	}(channel, env)
}

func (h *Hub) publishUsers(userIDs []string, payload any) {
	if h.rdb == nil || !h.rdb.Ready() {
		return
	}
	ids := make([]string, 0, len(userIDs))
	for _, id := range userIDs {
		if id == "" {
			continue
		}
		ids = append(ids, id)
	}
	if len(ids) == 0 {
		return
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return
	}
	env, err := json.Marshal(redisEnvelope{Origin: h.originID, Kind: "users", UserIDs: ids, Payload: raw})
	if err != nil {
		return
	}
	go func(env []byte) {
		if err := h.rdb.RDB.Publish(context.Background(), channelUsers, env).Err(); err != nil {
			log.Printf("ws redis publish: %v", err)
		}
	}(env)
}
