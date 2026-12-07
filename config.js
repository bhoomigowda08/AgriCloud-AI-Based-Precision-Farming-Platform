/* AgriCloud settings. */
window.AGRI_CONFIG = {
  /* Paper's AgriCloud-ViT model. Host api_server.py from the project-source folder
     (for example on Render, Railway or Hugging Face Spaces) and paste its address here,
     like 'https://agricloud-api.onrender.com'. Leave empty to use cloud vision AI only. */
  VIT_API_URL: '',

  /* Cloud vision AI, used when the ViT server is empty or not reachable.
     Also used for the advisor and translations. This key is visible to anyone
     who opens the site: restrict it to your Netlify address in Google AI Studio. */
  GEMINI_API_KEY: '',
  GEMINI_MODELS: ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash', 'gemini-flash-lite-latest'],

  /* Paper settings */
  CONFIDENCE_THRESHOLD: 0.85, // below this the app asks for a second photo
  BLUR_THRESHOLD: 40,         // Laplacian variance on a 256 px copy; lower = blurry

  /* data.gov.in key for live mandi prices (sample key returns only 10 rows) */
  DATA_GOV_API_KEY: '',
};
