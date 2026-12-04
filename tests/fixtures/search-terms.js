// Terms that match nothing in any environment, from the perf suite's
// tests/data/search-terms.json (rpa-ai-guidance-hub-perf-tests). Terms that
// must find something come from the guides discovered at run time.
const noResultTerms = Object.freeze(['zzqxv', 'qwxplorbn', 'vxkzjqpt'])

// The hub's search box and the UI's schema both cap a search at this
const MAX_SEARCH_LENGTH = 500

/**
 * A search one character longer than the hub accepts. Typed into the
 * address, as the search box itself stops at the limit.
 *
 * @returns {string} The search words.
 */
function tooLongSearch () {
  return 'a'.repeat(MAX_SEARCH_LENGTH + 1)
}

export {
  noResultTerms,
  tooLongSearch
}
