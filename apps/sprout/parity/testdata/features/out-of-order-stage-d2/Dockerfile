
FROM busybox AS target
COPY --from=build /d2 /out
	
FROM alpine AS build
COPY /Dockerfile /d2

FROM target
