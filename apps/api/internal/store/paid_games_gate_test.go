package store

import "testing"

func TestPaidGamesCreateIsFree(t *testing.T) {
	if !PaidGamesCreateIsFree(false, false) {
		t.Fatal("paid games off must force free create")
	}
	if PaidGamesCreateIsFree(true, false) {
		t.Fatal("paid games on must keep a paid create request")
	}
	if !PaidGamesCreateIsFree(true, true) {
		t.Fatal("explicit free create must stay free")
	}
}

func TestPaidGamesUpdateIsFree(t *testing.T) {
	if !PaidGamesUpdateIsFree(false, true, false) {
		t.Fatal("free cup must stay free while paid games are off")
	}
	if PaidGamesUpdateIsFree(false, false, false) {
		t.Fatal("existing paid cup must stay paid while paid games are off")
	}
	if !PaidGamesUpdateIsFree(false, false, true) {
		t.Fatal("existing paid cup may still convert to free")
	}
	if PaidGamesUpdateIsFree(true, true, false) {
		t.Fatal("paid games on must keep a paid update request")
	}
}
