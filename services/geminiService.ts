
import { GoogleGenAI } from "@google/genai";

// Assume process.env.API_KEY is available in the environment
const apiKey = process.env.API_KEY;
if (!apiKey) {
    console.warn("API_KEY environment variable not set for Gemini. AI features will be disabled.");
}
const ai = new GoogleGenAI({ apiKey: apiKey || '' });

export const getSatelliteInfo = async (satelliteName: string): Promise<string> => {
    if (!apiKey) {
        return "Gemini API key is not configured. Please set the API_KEY environment variable.";
    }
  
    const prompt = `Provide a concise and interesting summary for the satellite named "${satelliteName}". Include its primary mission, launch date or period, and one unique or noteworthy fact. Format it in a single paragraph.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error fetching satellite info from Gemini:", error);
        return "Could not retrieve additional information at this time. The request may have been blocked or an error occurred.";
    }
};
