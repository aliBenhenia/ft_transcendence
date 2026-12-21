import io
import uuid

from PIL import Image, ImageOps
from django.http import HttpResponse, HttpResponseNotFound

from .models import Photo

MAX_BYTES = 6 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 40_000_000


def save_avatar(user, upload):
    """Checks, shrinks and stores a picture. Raises ValueError when it is not one."""
    if upload.size > MAX_BYTES:
        raise ValueError('The picture is too large (6 MB at most).')
    try:
        image = Image.open(upload)
        if image.format not in ('JPEG', 'PNG', 'WEBP', 'GIF'):
            raise ValueError
        image = ImageOps.exif_transpose(image).convert('RGB')
        image = ImageOps.fit(image, (400, 400))
        out = io.BytesIO()
        image.save(out, 'JPEG', quality=85)
    except Exception:
        raise ValueError('Invalid image file. Please upload a valid image.')
    name = f'{uuid.uuid4().hex}.jpg'
    Photo.objects.filter(owner=user).delete()
    Photo.objects.create(name=name, content_type='image/jpeg', data=out.getvalue(), owner=user)
    return f'/media/avatars/{name}'


def avatar(request, name):
    photo = Photo.objects.filter(name=name).first()
    if not photo:
        return HttpResponseNotFound()
    response = HttpResponse(bytes(photo.data), content_type=photo.content_type)
    response['Cache-Control'] = 'public, max-age=31536000, immutable'
    response['X-Content-Type-Options'] = 'nosniff'
    return response
