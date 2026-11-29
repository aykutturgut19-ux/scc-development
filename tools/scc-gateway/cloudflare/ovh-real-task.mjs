// MR3-01: the historic direct OVH CLI must never self-authorize inference.
// Preserve the original quota/receipt implementation in the parent revision.
console.error('SCC_OVH_CLI_HELD: central free-account acceptance required');
process.exitCode=1;
