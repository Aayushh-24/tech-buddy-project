// File Path: netlify/functions/call-gemini.cjs

const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

// Your Gemini API Key should be stored in Netlify's environment variables, NOT here.
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

exports.handler = async (event) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    // Get the data sent from the frontend
    const { systemInstruction, userPrompt, image } = JSON.parse(event.body);

    if (!GEMINI_API_KEY) {
      throw new Error("Gemini API key is not configured on the server.");
    }
    
    // --- Construct the payload for the Gemini API ---
    let parts = [{ text: userPrompt }];
    if (image) {
      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: image.content
        }
      });
    }

    const payload = {
      contents: [{ parts }],
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
    };

    // --- Make the call to the actual Gemini API ---
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorBody = await response.text();
        console.error("Gemini API Error:", errorBody);
        throw new Error(`Google API responded with status: ${response.status}`);
    }

    const result = await response.json();
    
    // --- Process the response and send it back to the frontend ---
    let responseText = "I'm sorry, I couldn't generate a valid response.";
    if (result.candidates && result.candidates[0].content) {
        responseText = result.candidates[0].content.parts[0].text;
    } else if (result.candidates && result.candidates[0].finishReason === 'SAFETY') {
        responseText = "I'm sorry, my response was blocked due to safety policies.";
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: responseText }) // Send response back in a JSON object
    };

  } catch (error) {
    console.error('Error in Netlify function:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `An error occurred with the AI service: ${error.message}` })
    };
  }
};