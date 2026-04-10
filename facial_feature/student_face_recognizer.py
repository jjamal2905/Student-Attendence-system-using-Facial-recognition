# student_face_recognizer.py

import cv2
import os
import sys

def recognize_student_face(image_path, course_id, section):
    # Initialize face cascade and face recognizer
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    recognizer = cv2.face.LBPHFaceRecognizer_create()

    # Get the absolute path to the server directory
    current_dir = os.path.dirname(os.path.abspath(__file__))
    server_dir = os.path.join(os.path.dirname(current_dir), 'server')

    # Load the trained model for this course and section
    classifier_path = os.path.join(server_dir, 'data', 'student_classifiers', f'{course_id}_section_{section}_classifier.yml')
    if not os.path.exists(classifier_path):
        print(f"No trained classifier found at: {classifier_path}")
        return None

    recognizer.read(classifier_path)

    # Load student labels
    label_path = os.path.join(server_dir, 'data', 'student_classifiers', f'{course_id}_section_{section}_labels.txt')
    if not os.path.exists(label_path):
        print(f"No student labels found at: {label_path}")
        return None

    # Read student labels
    label_to_student = {}
    with open(label_path, 'r') as f:
        for line in f:
            parts = line.strip().split(',')
            if len(parts) == 2:
                roll_number, label = parts
                label_to_student[int(label)] = roll_number

    print(f"Loaded {len(label_to_student)} student labels")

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
                if label in label_to_student:
                    roll_number = label_to_student[label]
                    print(f"RECOGNIZED:{roll_number}")
                    return roll_number
                else:
                    print(f"Label {label} not found in student labels")
        except Exception as e:
            print(f"Error during recognition: {str(e)}")
            return None

    print("No matching face found")
    return None

if __name__ == "__main__":
    if len(sys.argv) > 3:
        image_path = sys.argv[1]
        course_id = sys.argv[2]
        section = sys.argv[3]
        recognize_student_face(image_path, course_id, section)
    else:
        print("Please provide image path, course ID, and section")
