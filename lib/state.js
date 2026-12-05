// Shared mutable state for the bot process
module.exports = {
  following: null,      // player name the bot is following, or null
  allowInteract: true,  // whether dig/place/attack are allowed
  connectedAt: null,    // Date.now() of last successful spawn
  lastAI: null          // last NVIDIA AI decision summary
};
