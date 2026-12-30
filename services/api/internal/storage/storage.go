package storage

import (
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"
)

type Storage interface {
	Save(file *multipart.FileHeader, maxBytes int64) (string, error)
}

type LocalStorage struct {
	dir       string
	publicURL string
}

func NewLocalStorage(dir, publicURL string) (*LocalStorage, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("create upload dir: %w", err)
	}
	return &LocalStorage{
		dir:       dir,
		publicURL: strings.TrimRight(publicURL, "/"),
	}, nil
}

var allowedMIMEs = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
}

func (l *LocalStorage) Save(fh *multipart.FileHeader, maxBytes int64) (string, error) {
	if fh.Size <= 0 {
		return "", fmt.Errorf("empty file")
	}
	if fh.Size > maxBytes {
		return "", fmt.Errorf("file exceeds maximum allowed size")
	}

	src, err := fh.Open()
	if err != nil {
		return "", fmt.Errorf("open uploaded file: %w", err)
	}
	defer src.Close()

	buf := make([]byte, 512)
	n, err := src.Read(buf)
	if err != nil && err != io.EOF {
		return "", fmt.Errorf("read file header: %w", err)
	}
	mimeType := http.DetectContentType(buf[:n])
	ext, ok := allowedMIMEs[mimeType]
	if !ok {
		return "", fmt.Errorf("unsupported image type: %s (allowed: jpeg, png, webp)", mimeType)
	}

	if _, err := src.Seek(0, io.SeekStart); err != nil {
		return "", fmt.Errorf("seek file: %w", err)
	}

	filename := uuid.NewString() + ext
	dstPath := filepath.Join(l.dir, filename)
	dst, err := os.Create(dstPath)
	if err != nil {
		return "", fmt.Errorf("create destination file: %w", err)
	}
	defer dst.Close()

	if _, err := io.Copy(dst, io.LimitReader(src, maxBytes+1)); err != nil {
		_ = os.Remove(dstPath)
		return "", fmt.Errorf("write uploaded file: %w", err)
	}

	return l.publicURL + "/uploads/" + filename, nil
}
