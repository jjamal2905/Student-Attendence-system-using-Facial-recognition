# face_recognizer.py

import cv2
import os
import sys

def recognize_face(image_path):
    # Initialize face cascade and face recognizer
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    recognizer = cv2.face.LBPHFaceRecognizer_create()

    # Get the absolute path to the server directory
    current_dir = os.path.dirname(os.path.abspath(__file__))
    server_dir = os.path.join(os.path.dirname(current_dir), 'server')

    # Load the trained model
    classifier_path = os.path.join(server_dir, 'data', 'classifier.yml')
    if not os.path.exists(classifier_path):
        print(f"No trained classifier found at: {classifier_path}")
        return None

    recognizer.read(classifier_path)

    # Load user labels
    label_path = os.path.join(server_dir, 'data', 'user_labels.txt')
    if not os.path.exists(label_path):
        print(f"No user labels found at: {label_path}")
        return None

    # Read user labels
    label_to_user = {}
    with open(label_path, 'r') as f:
        for line in f:
            username, label = line.strip().split(',')
            label_to_user[int(label)] = username

    print(f"Loaded {len(label_to_user)} user labels")

    # Read and process the image
    frame = cv2.imread(image_path)
    if frame is None:
        print(f"Could not read image at: {image_path}")
        return None

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, 1.3, 5)

    print(f"Found {len(faces)} faces in image")

    for (x, y, w, h) in faces:
        face_img = gray[y:y+h, x:x+w]
        face_img = cv2.resize(face_img, (200, 200))  # Resize to match training size

        try:
            label, confidence = recognizer.predict(face_img)
            print(f"Prediction: Label={label}, Confidence={confidence}")
            if confidence < 100:  # Lower confidence is better
                if label in label_to_user:
                    username = label_to_user[label]
                    print(f"RECOGNIZED:{username}")
                    return username
                else:
                    print(f"Label {label} not found in user labels")
        except Exception as e:
            print(f"Error during recognition: {str(e)}")
            return None

    print("No matching face found")
    return None

if __name__ == "__main__":
    if len(sys.argv) > 1:
        image_path = sys.argv[1]
        recognize_face(image_path)
    else:
        print("Please provide an image path")
