/**
 * NVIDIA AI Brain module for PracticeHelper bot
 * Communicates with NVIDIA API (OpenAI-compatible endpoint) to decide actions
 */

const axios = require('axios');

// Load config from environment
require('dotenv').config();

const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const OWNER_USERNAME = process.env.OWNER_USERNAME;

// NVIDIA NIM — OpenAI-compatible endpoint
const NVIDIA_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_MODEL = 'meta/llama-3.3-70b-instruct';

let lastResponseTime = 0;

if (!NVIDIA_API_KEY) {
  console.warn('[NVIDIA AI] No NVIDIA_API_KEY set - AI features disabled, using basic command mode only');
}

async function queryNVIDIA(commandContext, userIntent) {
  if (!NVIDIA_API_KEY) {
    console.warn('[NVIDIA AI] API key missing - falling back to basic command execution');
    return { action: 'none', reason: 'No NVIDIA API key configured' };
  }

  const currentTime = Date.now();
  const rateLimitWindow = 1000; // 1 second minimum between API calls
  
  if (currentTime - lastResponseTime < rateLimitWindow) {
    console.log('[NVIDIA AI] Rate limiting - skipping API call');
    return { action: 'none', reason: 'Rate limited' };
  }

  try {
    const systemPrompt = `You are a Minecraft Practice PvP bot controller. 
    The bot is named PracticeHelper and operates on a Paper PvP server.
    The owner is ${OWNER_USERNAME}.
    
    Available bot capabilities:
    - Movement: go to coordinates, follow owner, look at points
    - Block interaction: dig, place, mine blocks
    - Inventory: drop items, manage equipment
    - Combat: basic PvP actions
    
    Current command intent: ${userIntent}
    Context: ${commandContext}
    
    Respond with a JSON object with these fields:
    - action: one of [move, dig, place, follow, stop, say, equip, look, goto, ai-none]
    - details: object with relevant parameters (coords, item, etc.)
    - confidence: 0.0 to 1.0
    
    If the request is unclear or should be handled by basic commands, set action to "ai-none".`;
    
    const userPrompt = `Execute this command for the PracticeHelper bot:\n${userIntent}\n\nAvailable subcommands: help, status, come, follow, stop, say <msg>, equip <hand/armor>, look <x y z>, goto <x y z>, dig, place, drop <item>, ai <task>`;

    const response = await axios.post(
      NVIDIA_API_URL,
      {
        model: NVIDIA_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 500
      },
      {
        headers: {
          'Authorization': `Bearer ${NVIDIA_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    lastResponseTime = Date.now();
    
    // Parse the AI response - try to extract JSON from the response
    const aiResponse = response.data.choices[0].message.content;
    
    // Try to parse as JSON
    let parsed;
    try {
      parsed = JSON.parse(aiResponse);
    } catch (e) {
      // If not pure JSON, try to extract JSON object
      const match = aiResponse.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          parsed = JSON.parse(match[0]);
        } catch (e2) {
          parsed = null;
        }
      } else {
        parsed = null;
      }
    }
    
    if (parsed && parsed.action) {
      return {
        action: parsed.action,
        details: parsed.details || {},
        confidence: parsed.confidence || 0.5
      };
    }
    
    // Default fallback
    return { action: 'ai-none', reason: 'No valid action in AI response' };

  } catch (error) {
    console.error('[NVIDIA AI] API call failed:', error.message);
    lastResponseTime = Date.now();
    return { action: 'none', reason: `API error: ${error.message}` };
  }
}

module.exports = {
  queryNVIDIA,
  testConnection: async () => {
    if (!NVIDIA_API_KEY) return false;
    try {
      const response = await axios.get(
        'https://api.nvidia.com/v1/models',
        {
          headers: { 'Authorization': `Bearer ${NVIDIA_API_KEY}` }
        }
      );
      return response.status === 200;
    } catch (e) {
      return false;
    }
  }
};