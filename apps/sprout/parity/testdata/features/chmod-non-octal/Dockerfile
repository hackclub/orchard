
FROM alpine as base
RUN <<eot
	set -ex
	mkdir /input
	touch /input/file
	chmod 666 /input/file
	mkdir /input/dir
	chmod 124 /input/dir
	mkdir /expected
eot
RUN cp -a /input/file /expected/f1 && chmod go-w /expected/f1
RUN cp -a /input/file /expected/f2 && chmod u=rw,g=r,o=r /expected/f2
RUN cp -a /input/file /expected/f3 && chmod a+X /expected/f3
RUN mkdir -p /input/dirs/d1 && cp -a /input/dir /input/dirs/d1/d1
RUN cp -a /input/dirs/d1/. /expected/ && chmod go-w /expected/d1
RUN mkdir -p /input/dirs/d2 && cp -a /input/dir /input/dirs/d2/d2
RUN cp -a /input/dirs/d2/. /expected/ && chmod u+rw,g+r,o-x,o+w /expected/d2
RUN mkdir -p /input/dirs/d3 && cp -a /input/dir /input/dirs/d3/d3
RUN cp -a /input/dirs/d3/. /expected/ && chmod a+X /expected/d3


FROM scratch as result
COPY --from=base --chmod=go-w /input/file /f1
COPY --from=base --chmod=u=rw,g=r,o=r /input/file /f2
COPY --from=base --chmod=a+X /input/file /f3
COPY --from=base --chmod=go-w /input/dirs/d1 /
COPY --from=base --chmod=u+rw,g+r,o-x,o+w /input/dirs/d2 /
COPY --from=base --chmod=a+X /input/dirs/d3 /


FROM base
COPY --from=result / /actual/
RUN [ "$(stat -c %A /actual/f1)" = "$(stat -c %A /expected/f1)" ]
RUN [ "$(stat -c %A /actual/f2)" = "$(stat -c %A /expected/f2)" ]
RUN [ "$(stat -c %A /actual/f3)" = "$(stat -c %A /expected/f3)" ]
RUN [ "$(stat -c %A /actual/d1)" = "$(stat -c %A /expected/d1)" ]
RUN [ "$(stat -c %A /actual/d2)" = "$(stat -c %A /expected/d2)" ]
RUN [ "$(stat -c %A /actual/d3)" = "$(stat -c %A /expected/d3)" ]


