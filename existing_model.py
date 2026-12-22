
from io import BytesIO

import pycountry
from PIL import Image, ImageOps, UnidentifiedImageError
from transformers import pipeline


SUPPORTED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}

country_names = [country.name for country in pycountry.countries]
country_names.extend(
    [
        "India",
        "United States",
        "United Kingdom",
        "South Korea",
        "North Korea",
        "Taiwan",
        "Kosovo",
        "Palestine",
    ]
)
country_names = sorted(set(country_names))


def load_classifier():
    return pipeline(
        "zero-shot-image-classification",
        model="openai/clip-vit-base-patch32",
        device=-1,
    )


def classify_image(image_bytes, classifier):
    try:
        image = Image.open(BytesIO(image_bytes))

        if image.format not in SUPPORTED_IMAGE_FORMATS:
            raise ValueError(
                "Please upload a JPG, JPEG, PNG, or WEBP image."
            )

        image = ImageOps.exif_transpose(image)
        image = image.convert("RGB")
        image.thumbnail((1024, 1024))

    except UnidentifiedImageError as error:
        raise ValueError(
            "The uploaded file is not a valid image."
        ) from error

    except OSError as error:
        raise ValueError(
            "The uploaded image could not be decoded."
        ) from error

    results = classifier(
        image,
        candidate_labels=country_names,
        hypothesis_template="The national flag of {}.",
    )

    results = sorted(
        results,
        key=lambda item: item["score"],
        reverse=True,
    )

    top_predictions = [
        {
            "rank": index,
            "country": item["label"],
            "confidence": item["score"],
        }
        for index, item in enumerate(results[:5], 1)
    ]

    return {
        "country": top_predictions[0]["country"],
        "confidence": top_predictions[0]["confidence"],
        "predictions": top_predictions,
    }
