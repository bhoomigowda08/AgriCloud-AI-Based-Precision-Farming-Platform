/**
 * Real Trained Model Service
 * Uses Python backend API with 72% accuracy trained model
 */

export interface RealModelPrediction {
  isPlant?: boolean;
  disease: string;
  confidence: number;
  crop: string;
  isHealthy: boolean;
  explanation?: string;
  topPredictions: Array<{
    disease: string;
    crop: string;
    confidence: number;
  }>;
  severity?: {
    affectedAreaPercentage: number;
    healthyAreaPercentage: number;
    severity: string;
    stage: string;
    lesionCount: number;
    visualMask?: string;
    recommendedAction?: string;
  };
  edgeMetrics?: {
    laplacianVariance: number;
    blurStatus: string;
    illuminationStatus: string;
    compressionRatio: string;
    bandwidthReduction: string;
    edgeLatencyMs: number;
  };
  cadpStatus?: string;
  multiViewRequired?: boolean;
  treatment?: string[];
  prevention?: string[];
}

class RealModelService {
  private apiUrl = 'http://localhost:5000/api';
  private modelReady = false;

  /**
   * Check if API server is running
   */
  async loadModel(): Promise<void> {
    try {
      console.log('🔬 Connecting to model API...');

      const response = await fetch(`${this.apiUrl}/health`);
      const data = await response.json();

      if (data.status === 'healthy') {
        this.modelReady = true;
        console.log('✅ Model API connected successfully!');
        console.log(`   Classes: ${data.classes}`);
        console.log('   Model ready for predictions');
      }

    } catch (error) {
      console.error('❌ Error connecting to model API:', error);
      console.log('⚠️  Make sure Python API server is running: python api_server.py');
      throw error;
    }
  }

  /**
   * Check if model is loaded
   */
  isLoaded(): boolean {
    return this.modelReady;
  }

  /**
   * Predict disease from image file with optional farmer crop hint
   */
  async predict(imageFile: File, cropHint?: string): Promise<RealModelPrediction> {
    if (!this.modelReady) {
      throw new Error('Model API not ready. Call loadModel() first.');
    }

    try {
      const formData = new FormData();
      formData.append('image', imageFile);
      if (cropHint && cropHint !== 'Auto-detect') {
        formData.append('crop_hint', cropHint);
      }

      console.log('📤 Sending image to AgriCloud Multi-Crop API...');

      // Send to API
      const response = await fetch(`${this.apiUrl}/predict`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Prediction failed');
      }

      const pred = data.prediction || data;
      console.log('✅ Prediction received:', pred.disease);

      return {
        isPlant: pred.isPlant ?? data.isPlant ?? true,
        disease: pred.disease,
        crop: pred.crop,
        confidence: pred.confidence,
        isHealthy: pred.isHealthy,
        explanation: pred.explanation || data.explanation,
        topPredictions: pred.topPredictions || [],
        severity: data.severity || pred.severity,
        edgeMetrics: pred.edgeMetrics || data.edgeMetrics,
        cadpStatus: pred.cadpStatus || data.cadpStatus,
        multiViewRequired: pred.multiViewRequired ?? data.multiViewRequired ?? false,
        treatment: pred.treatment || data.treatment || [],
        prevention: pred.prevention || data.prevention || [],
      };

    } catch (error) {
      console.error('❌ Prediction error:', error);
      throw error;
    }
  }

  /**
   * Get all available classes from API
   */
  async getClasses(): Promise<any[]> {
    try {
      const response = await fetch(`${this.apiUrl}/classes`);
      const data = await response.json();
      return data.classes || [];
    } catch (error) {
      console.error('❌ Error fetching classes:', error);
      return [];
    }
  }

  /**
   * Disconnect from API
   */
  unload(): void {
    this.modelReady = false;
    console.log('✅ Model API disconnected');
  }
}

// Export singleton
export const realModelService = new RealModelService();
