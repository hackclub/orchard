
FROM alpine

# Basic case
ADD https://github.com/moby/buildkit.git#v0.31.1 /x
RUN cd /x && \
  [ -f go.mod ]

# Complicated case
ARG REPO="https://github.com/moby/buildkit.git"
ARG TAG="v0.31.1"
ADD --keep-git-dir=true --chown=4242:8484 ${REPO}#${TAG} /buildkit-chowned
RUN apk add git
USER 4242
RUN cd /buildkit-chowned && \
  [ -f go.mod ] && \
  [ "$(stat -c %u go.mod)" = "4242" ] && \
  [ "$(stat -c %g go.mod)" = "8484" ] && \
  [ -z "$(git status -s)" ]
