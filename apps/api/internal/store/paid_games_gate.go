package store

// PaidGamesCreateIsFree forces free entry when paid games are off.
// Currency is resolved separately from the DB currency matrix.
func PaidGamesCreateIsFree(paidGamesEnabled, requestedFree bool) bool {
	if !paidGamesEnabled {
		return true
	}
	return requestedFree
}

// PaidGamesUpdateIsFree keeps an already-paid cup paid while the flag is off.
// A free cup cannot become paid until paid games are enabled again.
func PaidGamesUpdateIsFree(paidGamesEnabled, currentlyFree, requestedFree bool) bool {
	if paidGamesEnabled {
		return requestedFree
	}
	if !currentlyFree {
		return requestedFree
	}
	return true
}
