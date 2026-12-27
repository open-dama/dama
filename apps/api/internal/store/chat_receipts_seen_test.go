package store

import "testing"

func TestSeenCountIncludingAuthor(t *testing.T) {
	if got := seenCountIncludingAuthor(0, "author"); got != 1 {
		t.Fatalf("author only: got %d", got)
	}
	if got := seenCountIncludingAuthor(1, "author"); got != 2 {
		t.Fatalf("author and peer: got %d", got)
	}
	if got := seenCountIncludingAuthor(1, ""); got != 1 {
		t.Fatalf("missing author: got %d", got)
	}
}

func TestApplySeenCountsIncludesAuthorAndPeer(t *testing.T) {
	msgs := []GameChatMessage{
		{ID: "m1", UserID: "author"},
		{ID: "m2", UserID: "peer"},
	}
	applySeenCounts(msgs, map[string]int{"m1": 1, "m2": 1}, 2)
	if msgs[0].SeenCount != 2 || msgs[0].SeenTotal != 2 {
		t.Fatalf("author message: got %d/%d", msgs[0].SeenCount, msgs[0].SeenTotal)
	}
	if msgs[1].SeenCount != 2 || msgs[1].SeenTotal != 2 {
		t.Fatalf("peer message: got %d/%d", msgs[1].SeenCount, msgs[1].SeenTotal)
	}
}

func TestApplySeenCountsAuthorOnlyWhenNobodyElseRead(t *testing.T) {
	msgs := []GameChatMessage{{ID: "m1", UserID: "author"}}
	applySeenCounts(msgs, map[string]int{}, 2)
	if msgs[0].SeenCount != 1 || msgs[0].SeenTotal != 2 {
		t.Fatalf("author only: got %d/%d", msgs[0].SeenCount, msgs[0].SeenTotal)
	}
}
