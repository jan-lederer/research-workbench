FROM node:22-bookworm AS node
FROM ubuntu:24.04 AS base
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    build-essential ca-certificates curl file git pkg-config libssl-dev \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/ /usr/local/
ENV CARGO_HOME=/opt/cargo RUSTUP_HOME=/opt/rustup
ENV PATH=/opt/cargo/bin:$PATH
RUN curl --proto '=https' --tlsv1.2 --fail --silent --show-error \
      https://sh.rustup.rs -o /tmp/research-rustup.sh \
    && sh /tmp/research-rustup.sh -y --profile minimal --no-modify-path --default-toolchain stable \
    && rm /tmp/research-rustup.sh
ARG BUILD_UID=1000
ARG BUILD_GID=1000
RUN if ! getent group "$BUILD_GID" >/dev/null; then groupadd --gid "$BUILD_GID" research-builder; fi \
    && if ! getent passwd "$BUILD_UID" >/dev/null; then useradd --uid "$BUILD_UID" --gid "$BUILD_GID" --create-home research-builder; fi \
    && mkdir /work && chown "$BUILD_UID:$BUILD_GID" /work
COPY entrypoint.sh /usr/local/bin/research-build
RUN chmod +x /usr/local/bin/research-build
WORKDIR /work
ENTRYPOINT ["/usr/local/bin/research-build"]

FROM base AS linux
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    patchelf libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev \
    librsvg2-dev libxdo-dev libdbus-1-dev \
    && rm -rf /var/lib/apt/lists/* \
    && chmod -R a+rX /opt/cargo /opt/rustup
ENV INSTALLER_PLATFORM=linux INSTALLER_EXPORT_DIR=/out
ENV CARGO_HOME=/work/.cargo CARGO_TARGET_DIR=/work/target npm_config_cache=/work/.npm-cache
ENV APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=true
USER ${BUILD_UID}:${BUILD_GID}

FROM base AS android
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    openjdk-17-jdk-headless unzip xz-utils zip libglu1-mesa libgtk-3-0 \
    && rm -rf /var/lib/apt/lists/*
ARG FLUTTER_VERSION=3.47.7
ARG FLUTTER_SHA256=af7455f540df951184c7953fbe3cf884766e7541dacf8571f9f582db03dd6230
ARG ANDROID_TOOLS_VERSION=15859902
ARG ANDROID_TOOLS_SHA256=4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583
ENV ANDROID_HOME=/opt/android-sdk ANDROID_SDK_ROOT=/opt/android-sdk
ENV ANDROID_NDK_HOME=/opt/android-sdk/ndk/28.2.13676358
ENV PATH=/opt/flutter/bin:/opt/android-sdk/cmdline-tools/latest/bin:/opt/android-sdk/platform-tools:$PATH
RUN curl --fail --location --retry 3 --silent --show-error \
      "https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_${FLUTTER_VERSION}-stable.tar.xz" -o /tmp/flutter.tar.xz \
    && echo "$FLUTTER_SHA256  /tmp/flutter.tar.xz" | sha256sum --check \
    && tar --extract --xz --file /tmp/flutter.tar.xz --directory /opt \
    && rm /tmp/flutter.tar.xz \
    && git config --system --add safe.directory /opt/flutter \
    && flutter config --no-analytics \
    && flutter precache --android --linux
RUN curl --fail --location --retry 3 --silent --show-error \
      "https://dl.google.com/android/repository/commandlinetools-linux-${ANDROID_TOOLS_VERSION}_latest.zip" -o /tmp/android-tools.zip \
    && echo "$ANDROID_TOOLS_SHA256  /tmp/android-tools.zip" | sha256sum --check \
    && mkdir -p /opt/android-sdk/cmdline-tools \
    && unzip -q /tmp/android-tools.zip -d /opt/android-sdk/cmdline-tools \
    && mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest \
    && rm /tmp/android-tools.zip \
    && yes | sdkmanager --licenses >/dev/null
RUN sdkmanager 'platform-tools' 'platforms;android-36' 'build-tools;36.0.0' 'ndk;28.2.13676358' \
    && rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android \
    && cargo install --locked cargo-ndk --version 4.1.2 \
    && chown -R "$BUILD_UID:$BUILD_GID" /opt/flutter /opt/android-sdk \
    && chmod -R a+rX /opt/cargo /opt/rustup
ENV INSTALLER_PLATFORM=android INSTALLER_EXPORT_DIR=/out
ENV CARGO_HOME=/work/.cargo CARGO_TARGET_DIR=/work/target PUB_CACHE=/work/.pub-cache GRADLE_USER_HOME=/work/.gradle
COPY android-entrypoint.sh /usr/local/bin/research-build-android
RUN chmod +x /usr/local/bin/research-build-android
USER ${BUILD_UID}:${BUILD_GID}
ENTRYPOINT ["/usr/local/bin/research-build-android"]

FROM base AS windows
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    clang llvm lld nsis \
    && rm -rf /var/lib/apt/lists/*
ARG CARGO_XWIN_VERSION=0.23.1
ENV XWIN_ARCH=x86_64 XWIN_CACHE_DIR=/opt/xwin
RUN rustup target add x86_64-pc-windows-msvc \
    && cargo install --locked cargo-xwin --version "$CARGO_XWIN_VERSION" \
    && cargo xwin cache xwin \
    && chmod -R a+rX /opt/cargo /opt/rustup /opt/xwin
# cargo-xwin may refresh its SDK cache metadata during a build. This directory
# exists only in the disposable container, and must be writable by its builder.
RUN chown -R "$BUILD_UID:$BUILD_GID" /opt/xwin
# Ubuntu provides Clang without the clang-cl command name. The adapter also
# handles absolute Unix source paths in Windows compiler mode.
COPY clang-cl.sh /usr/local/bin/clang-cl
COPY check-clang.mjs /opt/research-check-clang.mjs
# Ubuntu installs LLVM's Windows resource tools in this directory.
ENV PATH=/usr/lib/llvm-18/bin:$PATH
RUN chmod +x /usr/local/bin/clang-cl && node /opt/research-check-clang.mjs
ENV INSTALLER_PLATFORM=windows INSTALLER_EXPORT_DIR=/out
ENV CARGO_HOME=/work/.cargo CARGO_TARGET_DIR=/work/target npm_config_cache=/work/.npm-cache
USER ${BUILD_UID}:${BUILD_GID}
