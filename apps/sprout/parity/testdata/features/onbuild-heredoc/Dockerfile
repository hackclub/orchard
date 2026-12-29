
FROM busybox AS base
ONBUILD RUN <<EOF
echo "hello world" >> /dest
EOF

FROM base AS child

FROM scratch
COPY --from=child /dest /dest
