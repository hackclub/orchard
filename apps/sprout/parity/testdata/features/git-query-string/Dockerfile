
FROM scratch AS main
ADD https://github.com/moby/buildkit.git?tag=v0.31.1&subdir=frontend/dockerfile/docs /repo/

FROM scratch as withsubmod
COPY --from=main /repo/submod/file /repo/foo

FROM scratch AS withgit
COPY --from=main /repo/.git/HEAD /repo/foo

FROM main
		