# student_dataset_trainer.py

import cv2
import os
import numpy as np
import sys

def generate_student_dataset(roll_number, course_id, section):
    # Initialize the face cascade
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')

    # Start video capture
    cap = cv2.VideoCapture(0)
    
    # Get the absolute path to the server directory
    current_dir = os.path.dirname(os.path.abspath(__file__))
    server_dir = os.path.join(os.path.dirname(current_dir), 'server')
    
    # Create data directory in server/data/student_faces
    data_dir = os.path.join(server_dir, 'data', 'student_faces', course_id, f'section_{section}')
    if not os.path.exists(data_dir):
        os.makedirs(data_dir)
        print(f"Created data directory at: {data_dir}")

    # Create student directory
    student_dir = os.path.join(data_dir, roll_number)
    if not os.path.exists(student_dir):
        os.makedirs(student_dir)
        print(f"Created student directory at: {student_dir}")

    # Initialize image counter
    img_counter = 0

    print(f"Starting face registration for student {roll_number}")
    print("Please look at the camera and move your head slightly for better training")
    print("Press 'q' to stop capturing")

    while True:
        ret, frame = cap.read()
        if not ret:
            print("Failed to grab frame")
            break

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, 1.3, 5)

        for (x, y, w, h) in faces:
            cv2.rectangle(frame, (x, y), (x+w, y+h), (255, 0, 0), 2)
            if img_counter < 100:  # Capture up to 100 images
                face_img = gray[y:y+h, x:x+w]
                face_img = cv2.resize(face_img, (200, 200))  # Resize for consistency
                img_name = os.path.join(student_dir, f"face_{img_counter}.jpg")
                cv2.imwrite(img_name, face_img)
                img_counter += 1
                print(f"\rCapturing image {img_counter}/100", end="")

        cv2.imshow("Student Face Registration", frame)

        # Break if 'q' is pressed or enough images are captured
        if cv2.waitKey(1) & 0xFF == ord('q') or img_counter >= 100:
            break

    cap.release()
    cv2.destroyAllWindows()
    print("\nDataset collection completed.")
    
    # Train the classifier
    if img_counter > 0:  # Only train if we captured some images
        train_student_classifier(course_id, section, server_dir)
    else:
        print("No images captured. Training skipped.")

def train_student_classifier(course_id, section, server_dir):
    print("\nTraining classifier...")
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    recognizer = cv2.face.LBPHFaceRecognizer_create()

    data_dir = os.path.join(server_dir, 'data', 'student_faces', course_id, f'section_{section}')
    
    faces = []
    labels = []
    student_label = {}  # Dictionary to map roll numbers to labels
    current_label = 0

    # Iterate through all student directories
    for roll_number in os.listdir(data_dir):
        student_path = os.path.join(data_dir, roll_number)
        if os.path.isdir(student_path):
            student_label[roll_number] = current_label
            for filename in os.listdir(student_path):
                if filename.endswith(".jpg"):
                    image_path = os.path.join(student_path, filename)
                    face_img = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
                    faces.append(face_img)
                    labels.append(current_label)
            current_label += 1

    if not faces:
        print("No face images found for training")
        return False

    # Train the recognizer
    try:
        recognizer.train(faces, np.array(labels))
        
        # Save the classifier in server/data/student_classifiers directory
        classifier_dir = os.path.join(server_dir, 'data', 'student_classifiers')
        if not os.path.exists(classifier_dir):
            os.makedirs(classifier_dir)
            print(f"Created classifier directory at: {classifier_dir}")
        
        # Save the classifier
        classifier_path = os.path.join(classifier_dir, f'{course_id}_section_{section}_classifier.yml')
        recognizer.save(classifier_path)
        print(f"Saved classifier to: {classifier_path}")
        
        # Save the student labels mapping
        label_path = os.path.join(classifier_dir, f'{course_id}_section_{section}_labels.txt')
        with open(label_path, 'w') as f:
            for roll_number, label in student_label.items():
                f.write(f"{roll_number},{label}\n")
        print(f"Saved student labels to: {label_path}")
        
        print(f"Training completed successfully. Model saved at {classifier_path}")
        return True
    except Exception as e:
        print(f"Error training classifier: {str(e)}")
        return False

if __name__ == "__main__":
    if len(sys.argv) > 3:
        roll_number = sys.argv[1]
        course_id = sys.argv[2]
        section = sys.argv[3]
        print(f"Starting face registration for student: {roll_number}")
        generate_student_dataset(roll_number, course_id, section)
    else:
        print("Please provide roll number, course ID, and section")
