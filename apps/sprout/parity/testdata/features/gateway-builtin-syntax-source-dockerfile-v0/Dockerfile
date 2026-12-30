
# syntax=docker/dockerfile-upstream:master
FROM busybox AS build
RUN echo -n ok > /out
FROM scratch
COPY --from=build /out /out
