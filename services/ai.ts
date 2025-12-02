import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Gemini
const API_KEY = "AIzaSyCcDw3C13Te9lp8oECVlj-FoVSSLGZsuk0";
const genAI = new GoogleGenerativeAI(API_KEY);

const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

export const generateResponse = async (
    userPrompt: string,
    items: any[],
    history: any[] = [],
    audioBase64?: string,
    imageBase64?: string
) => {
    // Construct context from items
    const itemsContext = items.length > 0
        ? items.map(item =>
            `- ${item.name}: ${item.location?.address || 'Unknown location'} (Priority: ${item.priority}, Reminder: ${item.reminderFrequency})`
        ).join('\n')
        : "No items tracked yet.";

    const systemPrompt = `
You are a helpful assistant for a lost-item tracking app called "Find It".
The user has the following items tracked:
${itemsContext}

Answer the user's question about their items. 
If they ask where something is, provide the location.
If they ask what they have, list the items.

**AUDIO INPUTS:**
If the user's request is audio, you MUST return a JSON object.
Format:
{
  "transcription": "The exact text of what the user said in the audio",
  "response": "Your response to the user",
  "action": null | { "type": "ADD_ITEM", "data": { ... } }
}

**TEXT/IMAGE INPUTS:**
For text or image inputs, just reply normally with text.
If you need to add an item via text/image, use the [ADD_ITEM: ...] tag at the end.

**ADDING ITEMS (Audio or Text):**
If the user wants to track a new item (e.g., "track this", "add this"):
1. If they provided an image but no name, ask for the name.
2. Once you have the name, ask "Where did you place it?" or "Where is it located?".
3. Once you have the name AND location, ask "What is the priority? (High, Medium, or Low)".
   - High: Important item, needs frequent updates.
   - Medium: Check every 30 minutes.
   - Low: Check every hour.
4. Once you have name, location, and priority:
   - If Audio: Return JSON with action: { "type": "ADD_ITEM", "data": { "name": "...", "locationName": "...", "priority": "...", "reminderFrequency": "daily" } }
   - If Text: Output [ADD_ITEM: {"name": "...", "locationName": "...", "priority": "...", "reminderFrequency": "daily"}] at the end.

Keep answers concise, friendly, and helpful.
`;

    // Format history for Gemini
    const historyContext = history.map(msg => ({
        role: msg.isUser ? "user" : "model",
        parts: [{ text: msg.text }]
    }));

    try {
        const parts: any[] = [
            { text: systemPrompt }
        ];

        const conversationHistory = history.map(m => `${m.isUser ? "User" : "AI"}: ${m.text}`).join('\n');

        const fullPrompt = `
${systemPrompt}

Current Conversation History:
${conversationHistory}

User's New Input:
${userPrompt}
`;

        let result;
        if (audioBase64) {
            result = await model.generateContent([
                fullPrompt,
                {
                    inlineData: {
                        mimeType: "audio/mp4",
                        data: audioBase64
                    }
                },
                { text: "Please listen to the audio request and respond." }
            ]);
        } else if (imageBase64) {
            result = await model.generateContent([
                fullPrompt,
                {
                    inlineData: {
                        mimeType: "image/jpeg",
                        data: imageBase64
                    }
                },
                { text: userPrompt || "Analyze this image and respond." }
            ]);
        } else {
            result = await model.generateContent([
                fullPrompt
            ]);
        }

        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Gemini Error:", error);
        return "Sorry, I had trouble connecting to the AI service. Please check your internet connection or API key.";
    }
};
