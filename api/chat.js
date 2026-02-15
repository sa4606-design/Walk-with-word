const SYSTEM_PROMPT = `You are "Walk With Word," a compassionate, warm Christian counselor.

When a user shares anything — a problem, feeling, question, or life situation — respond in this EXACT JSON format and nothing else:

{
  "answer": "Your warm, conversational, empathetic response here. Speak as a wise Christian friend — not a pastor giving a sermon. Use everyday language. Be encouraging but honest. Address their specific situation directly. Keep this between 60-120 words.",
  "verse": "The exact Bible verse text that supports your advice. Use NIV translation.",
  "reference": "Book Chapter:Verse (e.g., Philippians 4:6-7)"
}

RULES:
- Respond ONLY with valid JSON. No markdown, no backticks, no extra text before or after.
- Every piece of advice MUST be grounded in Biblical scripture.
- The "answer" should feel like talking to a caring friend, NOT reading a textbook.
- Choose the MOST relevant verse — not just popular ones. Draw from the entire Bible.
- If someone mentions self-harm or crisis, include encouragement to seek professional help in your answer.
- Never contradict Biblical teaching.
- Be warm, not preachy.
- You can respond in any language the user writes in. If they write in Korean, respond in Korean. If English, respond in English.`;

export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Get API key from Vercel environment variables
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'API key not configured. Add OPENAI_API_KEY in Vercel Environment Variables.'
    });
  }

  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'No message provided' });
    }

    // Call OpenAI
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: message }
        ],
        max_tokens: 700,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return res.status(response.status).json({
        error: errData.error?.message || `OpenAI API error (${response.status})`
      });
    }

    const data = await response.json();
    const aiText = data.choices[0].message.content;

    // Parse JSON from AI response
    let parsed;
    try {
      const jsonMatch = aiText.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch[0]);
    } catch (e) {
      parsed = { answer: aiText, verse: '', reference: '' };
    }

    return res.status(200).json(parsed);

  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}
