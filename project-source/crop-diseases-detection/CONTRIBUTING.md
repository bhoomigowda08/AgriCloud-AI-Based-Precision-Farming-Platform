# Contributing to Crop Disease Detection System

First off, thank you for considering contributing to the Crop Disease Detection System! 🌾

It's people like you that make this project better for farmers across India and the world.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Development Setup](#development-setup)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Documentation](#documentation)

---

## Code of Conduct

This project and everyone participating in it is governed by our Code of Conduct. By participating, you are expected to uphold this code.

### Our Pledge

We pledge to make participation in our project a harassment-free experience for everyone, regardless of:
- Age, body size, disability, ethnicity
- Gender identity and expression
- Level of experience, education
- Nationality, personal appearance, race, religion
- Sexual identity and orientation

### Our Standards

**Positive behavior includes:**
- Using welcoming and inclusive language
- Being respectful of differing viewpoints
- Gracefully accepting constructive criticism
- Focusing on what is best for the community
- Showing empathy towards other community members

**Unacceptable behavior includes:**
- Trolling, insulting/derogatory comments
- Public or private harassment
- Publishing others' private information
- Other conduct which could reasonably be considered inappropriate

---

## How Can I Contribute?

### 🐛 Reporting Bugs

Before creating bug reports, please check existing issues to avoid duplicates.

**Bug Report Template:**

```markdown
**Describe the bug**
A clear description of what the bug is.

**To Reproduce**
Steps to reproduce the behavior:
1. Go to '...'
2. Click on '...'
3. Upload image '...'
4. See error

**Expected behavior**
What you expected to happen.

**Screenshots**
If applicable, add screenshots.

**Environment:**
- OS: [e.g., Windows 11, Ubuntu 22.04]
- Browser: [e.g., Chrome 120, Firefox 121]
- Python version: [e.g., 3.12.0]
- Node version: [e.g., 18.17.0]

**Additional context**
Any other context about the problem.
```

### ✨ Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues.

**Enhancement Template:**

```markdown
**Is your feature request related to a problem?**
A clear description of the problem.

**Describe the solution you'd like**
A clear description of what you want to happen.

**Describe alternatives you've considered**
Other solutions or features you've considered.

**Additional context**
Screenshots, mockups, or examples.
```

### 🌾 Adding New Crops/Diseases

We welcome contributions to add support for new crops!

**Steps:**
1. Collect dataset (minimum 100 images per disease class)
2. Organize in `datasets/new_crop/` folder
3. Update training scripts
4. Test model accuracy
5. Submit PR with:
   - Dataset link (if publicly available)
   - Model performance metrics
   - Updated documentation

### 🌍 Adding Language Support

To add a new language:

1. Add translations to `src/translations.ts`:
```typescript
export const translations = {
  // ... existing languages
  
  marathi: {
    analyze: 'विश्लेषण करा',
    upload: 'फोटो अपलोड करा',
    // ... more translations
  }
};
```

2. Update language selector in `LanguageSelector.tsx`
3. Test all UI components in new language
4. Submit PR

### 💻 Code Contributions

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Test thoroughly
5. Commit (`git commit -m 'Add amazing feature'`)
6. Push (`git push origin feature/amazing-feature`)
7. Open a Pull Request

---

## Development Setup

### Prerequisites

```bash
# Check versions
python --version  # Should be 3.12+
node --version    # Should be 18+
npm --version     # Should be 9+
git --version     # Any recent version
```

### Fork & Clone

```bash
# Fork on GitHub, then clone your fork
git clone https://github.com/YOUR_USERNAME/crop-disease-detector.git
cd crop-disease-detector

# Add upstream remote
git remote add upstream https://github.com/ORIGINAL_OWNER/crop-disease-detector.git
```

### Install Dependencies

```bash
# Python dependencies
pip install -r requirements.txt

# Node dependencies
npm install

# Development tools
pip install pylint black pytest
npm install -D eslint prettier
```

### Environment Setup

```bash
# Create .env file
cp .env.example .env

# Add your API keys
echo "VITE_GEMINI_API_KEY=your_key_here" >> .env
```

### Run Development Servers

```bash
# Terminal 1: Backend
python api_server.py

# Terminal 2: Frontend
npm run dev
```

---

## Pull Request Process

### Before Submitting

- [ ] Code follows project style guidelines
- [ ] All tests pass locally
- [ ] New code has tests
- [ ] Documentation is updated
- [ ] No unnecessary files included
- [ ] Commit messages are clear

### PR Template

```markdown
## Description
Brief description of changes.

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests pass
- [ ] Manual testing completed

## Screenshots (if applicable)
Add screenshots for UI changes.

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex code
- [ ] Documentation updated
- [ ] No new warnings generated
- [ ] Tests added and passing
```

### Review Process

1. **Automated checks** will run (CI/CD)
2. **Maintainer review** (usually within 3 days)
3. **Requested changes** addressed by contributor
4. **Approval & merge** by maintainer

---

## Coding Standards

### Python Style (PEP 8)

```python
# Good ✅
def detect_disease(image_path: str) -> dict:
    """
    Detect disease in crop image.
    
    Args:
        image_path: Path to crop image file
        
    Returns:
        Dictionary with disease name and confidence
    """
    model = load_model()
    prediction = model.predict(image_path)
    return {
        'disease': prediction.name,
        'confidence': prediction.score
    }

# Bad ❌
def dd(ip):
    m=lm()
    p=m.p(ip)
    return {'d':p.n,'c':p.s}
```

**Python Guidelines:**
- Use meaningful variable names
- Add docstrings to all functions
- Type hints for function parameters
- Maximum line length: 100 characters
- Use Black for formatting: `black *.py`
- Run pylint: `pylint api_server.py`

### TypeScript/React Style

```typescript
// Good ✅
interface DiseaseResult {
  disease: string;
  confidence: number;
  treatments: string[];
}

const analyzeCrop = async (imageFile: File): Promise<DiseaseResult> => {
  const formData = new FormData();
  formData.append('file', imageFile);
  
  const response = await fetch('/api/predict', {
    method: 'POST',
    body: formData
  });
  
  return response.json();
};

// Bad ❌
const ac = async (f) => {
  let fd = new FormData();
  fd.append('file', f);
  let r = await fetch('/api/predict', {method: 'POST', body: fd});
  return r.json();
}
```

**TypeScript Guidelines:**
- Use TypeScript, not JavaScript
- Define interfaces for data structures
- Use arrow functions
- Destructure props
- Use hooks properly
- Format with Prettier: `npm run format`
- Lint with ESLint: `npm run lint`

### Git Commit Messages

**Format:**
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Code style (formatting, missing semicolons)
- `refactor`: Code refactoring
- `test`: Adding tests
- `chore`: Maintenance tasks

**Examples:**

```bash
# Good ✅
git commit -m "feat(api): add endpoint for bulk image processing"
git commit -m "fix(ui): resolve image upload button not working on mobile"
git commit -m "docs(readme): update installation instructions"

# Bad ❌
git commit -m "fixed stuff"
git commit -m "WIP"
git commit -m "asdfasdf"
```

---

## Testing Guidelines

### Python Tests

```python
# tests/test_api.py
import pytest
from api_server import app

@pytest.fixture
def client():
    app.config['TESTING'] = True
    with app.test_client() as client:
        yield client

def test_health_check(client):
    """Test /api/health endpoint"""
    response = client.get('/api/health')
    assert response.status_code == 200
    assert response.json['status'] == 'healthy'

def test_predict_endpoint(client):
    """Test /api/predict with image"""
    with open('tests/fixtures/tomato_leaf.jpg', 'rb') as img:
        response = client.post(
            '/api/predict',
            data={'file': img},
            content_type='multipart/form-data'
        )
    
    assert response.status_code == 200
    assert 'predictions' in response.json
    assert response.json['success'] is True
```

**Run Python tests:**
```bash
pytest tests/ -v
pytest --cov=. tests/  # With coverage
```

### TypeScript/React Tests

```typescript
// src/components/__tests__/DiseaseDetector.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { DiseaseDetector } from '../DiseaseDetector';

describe('DiseaseDetector', () => {
  it('renders upload button', () => {
    render(<DiseaseDetector />);
    const button = screen.getByText(/upload image/i);
    expect(button).toBeInTheDocument();
  });

  it('shows loading state during analysis', async () => {
    render(<DiseaseDetector />);
    const file = new File(['dummy'], 'test.jpg', { type: 'image/jpeg' });
    
    const input = screen.getByLabelText(/upload/i);
    fireEvent.change(input, { target: { files: [file] } });
    
    expect(screen.getByText(/analyzing/i)).toBeInTheDocument();
  });
});
```

**Run TypeScript tests:**
```bash
npm test
npm run test:coverage  # With coverage
```

### Test Coverage Goals

- **Python**: Minimum 80% coverage
- **TypeScript**: Minimum 70% coverage
- All new features must have tests
- Bug fixes should include regression tests

---

## Documentation

### Code Documentation

**Python:**
```python
def train_model(dataset_path: str, epochs: int = 10) -> Model:
    """
    Train crop disease detection model.
    
    This function trains a MobileNetV2-based model on the provided
    dataset using transfer learning.
    
    Args:
        dataset_path: Path to dataset directory containing train/val/test splits
        epochs: Number of training epochs (default: 10)
        
    Returns:
        Trained Keras model instance
        
    Raises:
        FileNotFoundError: If dataset_path doesn't exist
        ValueError: If epochs < 1
        
    Example:
        >>> model = train_model('datasets/indian_crops', epochs=20)
        >>> model.save('models/my_model.h5')
    """
```

**TypeScript:**
```typescript
/**
 * Detect disease in crop image using AI model
 * 
 * @param imageFile - Image file of crop leaf
 * @param language - User's preferred language for results
 * @returns Promise resolving to disease detection results
 * @throws {Error} If image upload fails or API is unavailable
 * 
 * @example
 * ```ts
 * const result = await detectDisease(imageFile, 'hindi');
 * console.log(result.disease); // "टमाटर का अगेती झुलसा"
 * ```
 */
export async function detectDisease(
  imageFile: File,
  language: Language = 'english'
): Promise<DiseaseResult> {
  // Implementation
}
```

### README Updates

When adding features:
- Update Features section
- Add usage examples
- Update API documentation
- Add screenshots/GIFs if UI changed

### CHANGELOG

For each release, update CHANGELOG.md:

```markdown
## [1.2.0] - 2025-10-15

### Added
- Support for 15 new Indian crops
- Offline mode for mobile app
- Batch processing API endpoint

### Changed
- Improved model accuracy from 72% to 85%
- Faster image preprocessing (50% reduction)

### Fixed
- Mobile upload button not responding on iOS
- Memory leak in image caching

### Deprecated
- Old `/predict` endpoint (use `/api/predict` instead)
```

---

## Community

### Communication Channels

- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: Questions and general discussion
- **Discord**: Real-time chat (join link in README)
- **Twitter**: [@CropDiseaseAI](https://twitter.com/CropDiseaseAI) for updates

### Getting Help

Stuck? Here's where to ask:

1. **Search existing issues** - Someone may have faced this before
2. **Check documentation** - README, Wiki, DEPLOYMENT.md
3. **Ask in Discussions** - Community can help
4. **Create an issue** - For bugs or feature requests

### Recognition

Contributors are recognized in:
- README.md Contributors section
- Monthly newsletter
- Release notes
- Social media shoutouts

---

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

## Questions?

Feel free to reach out:
- Email: thotakurayaswanth104@gmail.com
- GitHub: @yesh00008

---

<div align="center">

**Thank you for contributing! 🌾💚**

[⬆ Back to Top](#contributing-to-crop-disease-detection-system)

</div>
