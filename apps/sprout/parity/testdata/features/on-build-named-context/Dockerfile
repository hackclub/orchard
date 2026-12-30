
FROM busybox:latest AS base
ONBUILD COPY --from=otherstage /testfile /out/foo

	FROM alpine AS otherstage
	RUN echo -n "hello" > /testfile
	
	FROM base AS inputstage
	
	FROM scratch
	COPY --from=inputstage /out/foo /bar
