import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Gemini
// TODO: Replace with your actual API key or use an environment variable
const API_KEY = "AIzaSyBjf9u4lXFtxg60ujQ3CnLj1BIdiduevl8";
const genAI = new GoogleGenerativeAI(API_KEY);

const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });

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
If the user's request is audio, start your response with "You said: [transcription of audio]\n\n". Then provide your answer.
If an image is provided, analyze it to identify items or context that might help the user find something or add an item.

**ADDING ITEMS:**
If the user wants to track a new item (e.g., "track this", "add this"):
1. If they provided an image but no name, ask for the name.
2. Once you have the name, ask "Where did you place it?" or "Where is it located?".
3. Once you have the name AND location, ask "What is the priority? (High, Medium, or Low)".
   - High: Important item, needs frequent updates.
   - Medium: Check every 30 minutes.
   - Low: Check every hour.
4. Once you have name, location, and priority, output a JSON action at the END of your response to add it.
   Format: [ADD_ITEM: {"name": "Item Name", "locationName": "Location Description", "priority": "high" | "medium" | "low", "reminderFrequency": "daily"}]
   
Example:
User: "Track this" (with image of a wallet)
AI: "I see a wallet. What would you like to name it?"
User: "My Red Wallet"
AI: "Got it. Where did you leave your Red Wallet?"
User: "On the kitchen table"
AI: "Understood. And what is the priority for this item?"
User: "High"
AI: "Okay. I've added your Red Wallet at the kitchen table with High priority. [ADD_ITEM: {"name": "Red Wallet", "locationName": "On the kitchen table", "priority": "high", "reminderFrequency": "daily"}]"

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
