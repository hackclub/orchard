
FROM alpine
ARG REPO="https://github.com/moby/buildkit.git"
ARG TAG="v0.31.1"
ADD ${REPO}#${TAG} /nogitdir
RUN [ -f /nogitdir/go.mod ]
RUN [ ! -d /nogitdir/.git ]
