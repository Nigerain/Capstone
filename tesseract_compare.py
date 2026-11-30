"""The Tesseract engine, used only to compare OCR accuracy against Google Vision.

Kept out of extractor.py so running a scan does not require opencv or numpy.
"""
import cv2
import numpy as np
import pytesseract
from PIL import Image


def preprocess_for_tesseract(image_path):
    # grayscale only; beat all thresholding variants in a 7x5 grid search (see ocr_grid_search.py)
    img = Image.open(image_path).convert("RGB")
    img_np = np.array(img)
    img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    return gray


def run_tesseract(image_path):
    processed = preprocess_for_tesseract(image_path)
    config = "--psm 12"
    return pytesseract.image_to_string(processed, config=config)
