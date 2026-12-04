package router

import (
	"errors"
	"fmt"
	"log"
	"maps"
	"net/http"
	"net/url"
	"slices"
	"strings"

	"error-propagation/vanilla-go/internal/apperr"
	"error-propagation/vanilla-go/internal/routehandler"
	"error-propagation/vanilla-go/internal/validation"
	"error-propagation/vanilla-go/internal/viewmodel"
)

type ResolveDependencies func(*url.URL) viewmodel.Dependencies

type handlerFunc func(*http.Request, viewmodel.Dependencies) (routehandler.Response, error)

func New(resolveDeps ResolveDependencies) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("GET /hello/{userID}", toHTTPHandler(resolveDeps, hello))
	mux.Handle("/", toHTTPHandler(resolveDeps, notFound))
	return mux
}

func hello(r *http.Request, deps viewmodel.Dependencies) (routehandler.Response, error) {
	return routehandler.HandleHello(r.Context(), deps, r.PathValue("userID"))
}

func notFound(r *http.Request, _ viewmodel.Dependencies) (routehandler.Response, error) {
	return routehandler.Response{}, fmt.Errorf("%w: no route for %s %s", apperr.ErrNotFound, r.Method, r.URL.Path)
}

// toHTTPHandler turns a handlerFunc into an http.Handler: it resolves the
// request's dependencies, maps any returned error to an HTTP response, and
// writes the result as plain text.
func toHTTPHandler(resolveDeps ResolveDependencies, handle handlerFunc) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		response, err := handle(r, resolveDeps(r.URL))
		if err != nil {
			response = errorResponse(err)
			log.Printf("%s %s -> %d: %v", r.Method, r.URL.RequestURI(), response.Status, err)
		}
		writeResponse(w, response)
	})
}

func writeResponse(w http.ResponseWriter, response routehandler.Response) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(response.Status)
	_, _ = w.Write([]byte(response.Body))
}

func errorResponse(err error) routehandler.Response {
	switch {
	case errors.Is(err, apperr.ErrBadRequest):
		return routehandler.Response{Status: http.StatusBadRequest, Body: badRequestBody(err)}
	case errors.Is(err, apperr.ErrNotFound):
		return statusResponse(http.StatusNotFound)
	case errors.Is(err, routehandler.ErrWeAreHavingProblems):
		return statusResponse(http.StatusServiceUnavailable)
	default:
		return statusResponse(http.StatusInternalServerError)
	}
}

func statusResponse(status int) routehandler.Response {
	return routehandler.Response{Status: status, Body: http.StatusText(status)}
}

func badRequestBody(err error) string {
	lines := []string{http.StatusText(http.StatusBadRequest)}
	if problems, ok := errors.AsType[*validation.ProblemsError](err); ok {
		for _, field := range slices.Sorted(maps.Keys(problems.Problems)) {
			lines = append(lines, field+": "+problems.Problems[field])
		}
	}
	return strings.Join(lines, "\n")
}
