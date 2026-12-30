
FROM busybox AS build
ADD --chmod=644 https://raw.githubusercontent.com/moby/buildkit/v0.31.1/README.md /tmp/foo1
ADD --chmod=755 https://raw.githubusercontent.com/moby/buildkit/v0.31.1/README.md /tmp/foo2
ADD --chmod=0413 https://raw.githubusercontent.com/moby/buildkit/v0.31.1/README.md /tmp/foo3

ARG mode
ADD --chmod=${mode} https://raw.githubusercontent.com/moby/buildkit/v0.31.1/README.md /tmp/foo4

RUN stat -c "%04a" /tmp/foo1 >> /dest && \
	stat -c "%04a" /tmp/foo2 >> /dest && \
	stat -c "%04a" /tmp/foo3 >> /dest && \
	stat -c "%04a" /tmp/foo4 >> /dest

FROM scratch
COPY --from=build /dest /dest
