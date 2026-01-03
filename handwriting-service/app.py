from flask import Flask, request, jsonify
import os
import time
import random

app = Flask(__name__)

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy', 'service': 'handwriting-analysis'})

@app.route('/analyze', methods=['POST'])
def analyze():
    """Analyze handwriting - mock implementation"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    # Mock analysis - return fake handwriting features
    analysis_id = f"analysis_{int(time.time())}_{random.randint(1000, 9999)}"
    
    # Generate mock features that look realistic
    features = {
        'writing_style': {
            'slant_angle': round(random.uniform(-15, 15), 2),
            'pressure': round(random.uniform(0.3, 0.9), 2),
            'spacing': round(random.uniform(0.8, 1.5), 2),
            'size': round(random.uniform(0.7, 1.3), 2)
        },
        'character_features': [round(random.uniform(0, 1), 3) for _ in range(50)],
        'similarity_vector': [round(random.uniform(-1, 1), 3) for _ in range(100)]
    }
    
    return jsonify({
        'analysis_id': analysis_id,
        'features': features,
        'confidence': round(random.uniform(0.7, 0.95), 2),
        'processing_time': round(random.uniform(0.5, 2.0), 2)
    })

@app.route('/compare', methods=['POST'])
def compare():
    """Compare two handwriting samples"""
    data = request.get_json()
    
    if not data or 'sample1' not in data or 'sample2' not in data:
        return jsonify({'error': 'Need sample1 and sample2 features'}), 400
    
    # Mock similarity calculation
    similarity = round(random.uniform(0.1, 0.9), 3)
    
    return jsonify({
        'similarity_score': similarity,
        'confidence': round(random.uniform(0.6, 0.9), 2),
        'is_same_writer': similarity > 0.7,
        'comparison_details': {
            'style_similarity': round(random.uniform(0.2, 0.9), 3),
            'character_similarity': round(random.uniform(0.3, 0.8), 3),
            'overall_match': similarity > 0.7
        }
    })

if __name__ == '__main__':
    print("🚀 Starting Handwriting Analysis Service...")
    print("📝 API available at: http://localhost:5000")
    print("❤️  Health check: http://localhost:5000/health")
    app.run(debug=True, port=5000)