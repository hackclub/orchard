package solver

import (
	"context"
	"net"
	"os"

	"go.opentelemetry.io/otel"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/trace"
	tracev1 "go.opentelemetry.io/proto/otlp/collector/trace/v1"
	"google.golang.org/grpc"
)

type discard struct {
	tracev1.UnimplementedTraceServiceServer
}

func (discard) Export(context.Context, *tracev1.ExportTraceServiceRequest) (*tracev1.ExportTraceServiceResponse, error) {
	return &tracev1.ExportTraceServiceResponse{}, nil
}

func ServeTraceSocket(path string) (func(), error) {
	os.Remove(path)
	l, err := net.Listen("unix", path)
	if err != nil {
		return nil, err
	}
	srv := grpc.NewServer()
	tracev1.RegisterTraceServiceServer(srv, discard{})
	go srv.Serve(l)
	otel.SetTracerProvider(sdktrace.NewTracerProvider(sdktrace.WithSampler(sdktrace.AlwaysSample())))
	return func() {
		srv.Stop()
		os.Remove(path)
	}, nil
}

func execSpan(ctx context.Context, name string) (context.Context, trace.Span) {
	return otel.Tracer("sprout").Start(ctx, name)
}
