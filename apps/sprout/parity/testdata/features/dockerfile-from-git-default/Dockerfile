
FROM busybox AS build
RUN echo -n fromgit > foo
FROM scratch
COPY --from=build foo bar

COPY --from=build foo bar2
