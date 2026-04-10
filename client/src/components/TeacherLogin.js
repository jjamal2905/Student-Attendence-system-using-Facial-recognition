import React, { useState, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import Webcam from 'react-webcam';
import './TeacherLogin.css';

function TeacherLogin() {
  const navigate = useNavigate();
  const [isRegistering, setIsRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isFaceLogin, setIsFaceLogin] = useState(false);
  const webcamRef = useRef(null);

  const videoConstraints = {
    width: 400,
    height: 300,
    facingMode: "user"
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    // Clear error messages when user starts typing
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validate passwords match for registration
    if (isRegistering && formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    try {
      if (isRegistering) {
        const response = await axios.post('http://localhost:5000/api/teacher/register', {
          username: formData.username,
          password: formData.password
        });
        setSuccess(response.data.message || 'Registration successful! You can now login.');
        setIsRegistering(false);
        setFormData({ username: '', password: '', confirmPassword: '' });
        setShowPassword(false);
        setShowConfirmPassword(false);
      } else {
        const response = await axios.post('http://localhost:5000/api/teacher/login', {
          username: formData.username,
          password: formData.password
        });
        if (response.data.token) {
          localStorage.setItem('token', response.data.token);
          navigate('/teacher/dashboard');
        } else {
          setError('Invalid response from server');
        }
      }
    } catch (error) {
      console.error('Error:', error);
      setError(error.response?.data?.message || (isRegistering ? 'Registration failed' : 'Invalid credentials'));
    }
  };

  const toggleMode = () => {
    setIsRegistering(!isRegistering);
    setError('');
    setSuccess('');
    setFormData({ username: '', password: '', confirmPassword: '' });
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleFaceLogin = async () => {
    try {
      setError('');
      const imageSrc = webcamRef.current.getScreenshot();
      
      // Convert base64 to blob
      const blob = await fetch(imageSrc).then(res => res.blob());
      
      const formData = new FormData();
      formData.append('image', blob, 'face.jpg');

      const response = await axios.post('http://localhost:5000/api/teacher/face-login', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data.token) {
        localStorage.setItem('token', response.data.token);
        navigate('/teacher/dashboard');
      }
    } catch (error) {
      console.error('Face login error:', error);
      setError(error.response?.data?.message || 'Face login failed');
      setIsFaceLogin(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1 className="login-title">{isRegistering ? 'Teacher Registration' : 'Teacher Login'}</h1>
        {!isFaceLogin ? (
          <>
            <form className="login-form" onSubmit={handleSubmit}>
              <div className="input-group">
                <input
                  className="input-field"
                  type="text"
                  id="username"
                  name="username"
                  placeholder="Username"
                  required
                  autoComplete="username"
                  autoFocus
                  value={formData.username}
                  onChange={handleChange}
                />
              </div>
              <div className="input-group">
                <div className="password-field">
                  <input
                    className="input-field"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder={isRegistering ? "Create Password" : "Password"}
                    required
                    autoComplete={isRegistering ? "new-password" : "current-password"}
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              {isRegistering && (
                <div className="input-group">
                  <div className="password-field">
                    <input
                      className="input-field"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      placeholder="Confirm Password"
                      required
                      autoComplete="new-password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              )}
              <button type="submit" className="login-button">
                {isRegistering ? 'Register' : 'Sign In'}
              </button>
            </form>
            <div className="login-divider">
              <span>OR</span>
            </div>
            <div className="face-login-section">
              <button
                className="face-login-button"
                onClick={() => setIsFaceLogin(true)}
              >
                Login with Face Recognition
              </button>
            </div>
          </>
        ) : (
          <div className="face-login-section">
            <div className="webcam-container">
              <Webcam
                audio={false}
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                videoConstraints={videoConstraints}
                className="webcam"
              />
            </div>
            <button
              className="face-login-button"
              onClick={handleFaceLogin}
            >
              Capture and Login
            </button>
            <button
              className="cancel-button"
              onClick={() => setIsFaceLogin(false)}
            >
              Cancel Face Login
            </button>
          </div>
        )}
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}
        {success && (
          <div className="success-message">
            {success}
          </div>
        )}
        <div className="switch-login">
          {isRegistering ? (
            <button onClick={toggleMode} className="toggle-button">
              Already have an account? Login
            </button>
          ) : (
            <button onClick={toggleMode} className="toggle-button">
              Need an account? Register
            </button>
          )}
        </div>
        <div className="switch-login">
          Are you an admin? <Link to="/admin/login">Login here</Link>
        </div>
      </div>
    </div>
  );
}

export default TeacherLogin; 