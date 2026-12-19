import { describe, expect, it } from 'vitest';
import { DEFAULT_ALBUMS, FALLBACK_ALBUM_ID, type GalleryImage } from '../../types/gallery';
import { isValidImageUrl, moveImageWithin, moveItem, removeAlbum, reorderImageTo } from '../galleryLogic';

const img = (id: string, albumId: string): GalleryImage => ({
  id,
  url: `/${id}.jpg`,
  title: id,
  alt: id,
  albumId,
  isFeatured: false,
  createdAt: '2026-01-01',
});

describe('galleryLogic', () => {
  it('moveItem przesuwa i ignoruje wyjście poza zakres', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });

  it('moveImageWithin zamienia z sąsiadem widocznym w filtrze', () => {
    const images = [img('a', 'x'), img('b', 'y'), img('c', 'x')];
    const result = moveImageWithin(images, 'c', -1, ['a', 'c']);
    expect(result.map((i) => i.id)).toEqual(['c', 'a', 'b']);
  });

  it('reorderImageTo przenosi zdjęcie na docelową pozycję', () => {
    const images = [img('a', 'x'), img('b', 'x'), img('c', 'x')];
    expect(reorderImageTo(images, 'c', 'a').map((i) => i.id)).toEqual(['c', 'a', 'b']);
    expect(reorderImageTo(images, 'a', 'c').map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(reorderImageTo(images, 'a', 'a')).toBe(images);
  });

  it('removeAlbum przenosi zdjęcia do „Inne” i chroni album „Inne”', () => {
    const images = [img('a', 'album-garden'), img('b', 'album-beach')];
    const result = removeAlbum(DEFAULT_ALBUMS, images, 'album-garden');
    expect(result.albums.some((a) => a.id === 'album-garden')).toBe(false);
    expect(result.images[0].albumId).toBe(FALLBACK_ALBUM_ID);
    expect(result.images[1].albumId).toBe('album-beach');
    expect(removeAlbum(DEFAULT_ALBUMS, images, FALLBACK_ALBUM_ID).albums).toHaveLength(4);
  });

  it('isValidImageUrl akceptuje http(s) i ścieżki względne', () => {
    expect(isValidImageUrl('https://a.pl/x.jpg')).toBe(true);
    expect(isValidImageUrl('/rowy-coast.png')).toBe(true);
    expect(isValidImageUrl('javascript:alert(1)')).toBe(false);
    expect(isValidImageUrl('')).toBe(false);
  });
});
